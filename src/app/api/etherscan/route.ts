import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";

export async function GET(req: NextRequest) {
  // 1. Auth check
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || !session.user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // 2. Parse query
  const searchParams = req.nextUrl.searchParams;
  const address = searchParams.get("address");
  const network = searchParams.get("network") || "mainnet";

  if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address)) {
    return NextResponse.json({ error: "invalid_address", message: "Please provide a valid Ethereum address" }, { status: 400 });
  }

  // 3. Select API URL
  let apiUrl = "";
  let apiKey = "";
  let chainId = "";
  switch (network) {
    case "mainnet":
      apiUrl = "https://api.etherscan.io/v2/api";
      chainId = "1";
      apiKey = process.env.ETHERSCAN_API_KEY || "";
      break;
    case "sepolia":
      apiUrl = "https://api.etherscan.io/v2/api";
      chainId = "11155111";
      apiKey = process.env.ETHERSCAN_API_KEY || "";
      break;
    case "polygon":
      apiUrl = "https://api.etherscan.io/v2/api";
      chainId = "137";
      apiKey = process.env.POLYGONSCAN_API_KEY || process.env.ETHERSCAN_API_KEY || "";
      break;
    default:
      return NextResponse.json({ error: "unsupported_network", message: "Network not supported" }, { status: 400 });
  }

  if (!apiKey) {
    return NextResponse.json({ error: "missing_api_key", message: "API key not configured for this network" }, { status: 500 });
  }

  try {
    const response = await fetch(`${apiUrl}?chainid=${chainId}&module=contract&action=getsourcecode&address=${address}&apikey=${apiKey}`);
    if (!response.ok) {
      throw new Error("Failed to fetch from block explorer");
    }

    const data = await response.json();
    if (data.status !== "1" || !data.result || data.result[0].SourceCode === "") {
      return NextResponse.json({ error: "not_verified", message: "Contract source code not verified or address is invalid" }, { status: 404 });
    }

    const contractData = data.result[0];
    let sourceCode = contractData.SourceCode;
    const contractName = contractData.ContractName;

    // Handle multiple files if verified via standard JSON input
    if (sourceCode.startsWith("{{")) {
      sourceCode = sourceCode.substring(1, sourceCode.length - 1);
    }
    if (sourceCode.startsWith("{")) {
      try {
        const parsed = JSON.parse(sourceCode);
        if (parsed.sources) {
          sourceCode = Object.entries(parsed.sources)
            .map(([path, content]: any) => `// File: ${path}\n${content.content}`)
            .join("\\n\\n");
        }
      } catch (e) {
        // If JSON parse fails, just use the raw source
      }
    }

    return NextResponse.json({ sourceCode, contractName });

  } catch (error: any) {
    console.error("Etherscan fetch error:", error);
    return NextResponse.json({ error: "fetch_failed", message: error.message }, { status: 500 });
  }
}
