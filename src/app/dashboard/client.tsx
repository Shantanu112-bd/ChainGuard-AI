"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Editor from "@monaco-editor/react";
import { Button } from "@/components/ui/button";

export function DashboardClient() {
  const [code, setCode] = useState("// Paste your Solidity smart contract here\\n");
  const [contractName, setContractName] = useState("MyContract");
  const [etherscanAddress, setEtherscanAddress] = useState("");
  const [network, setNetwork] = useState("mainnet");
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const router = useRouter();

  const handleFetchFromEtherscan = async () => {
    if (!etherscanAddress) return;
    setIsLoading(true);
    setFetchError("");
    try {
      const res = await fetch(`/api/etherscan?address=${etherscanAddress}&network=${network}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to fetch contract");
      }
      setCode(data.sourceCode);
      setContractName(data.contractName || "FetchedContract");
    } catch (e: any) {
      setFetchError(e.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRunAudit = async () => {
    if (!code || code.trim().length < 10) {
      alert("Please provide valid contract code.");
      return;
    }
    
    setIsLoading(true);
    try {
      const res = await fetch("/api/audit/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contractCode: code,
          contractName,
          network: etherscanAddress ? network : undefined
        })
      });
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.message || "Failed to trigger audit");
      }

      // Redirect to the live audit stream view
      router.push(`/audit/${data.auditId}`);

    } catch (e: any) {
      alert(e.message);
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col space-y-4">
      {/* Tools Panel */}
      <div className="p-4 rounded-lg border border-border/50 bg-card space-y-3">
        <h3 className="font-medium">Fetch from Block Explorer</h3>
        <div className="flex flex-wrap gap-3">
          <select 
            value={network} 
            onChange={(e) => setNetwork(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm ring-offset-background"
          >
            <option value="mainnet">Ethereum Mainnet</option>
            <option value="sepolia">Sepolia Testnet</option>
            <option value="polygon">Polygon</option>
          </select>
          <input 
            type="text" 
            placeholder="Contract Address (0x...)" 
            value={etherscanAddress}
            onChange={(e) => setEtherscanAddress(e.target.value)}
            className="flex-1 min-w-[200px] h-10 rounded-md border border-input bg-background px-3 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <Button onClick={handleFetchFromEtherscan} disabled={isLoading || !etherscanAddress}>
            {isLoading ? "Fetching..." : "Fetch Code"}
          </Button>
        </div>
        {fetchError && <p className="text-sm text-destructive">{fetchError}</p>}
      </div>

      <div className="flex items-center space-x-3">
        <label className="font-medium text-sm">Contract Name:</label>
        <input 
          type="text" 
          value={contractName}
          onChange={(e) => setContractName(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm w-64"
        />
      </div>

      {/* Editor */}
      <div className="flex-1 border border-border/50 rounded-lg overflow-hidden min-h-[400px]">
        <Editor
          height="100%"
          defaultLanguage="sol"
          theme="vs-dark"
          value={code}
          onChange={(val) => setCode(val || "")}
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            scrollBeyondLastLine: false,
          }}
        />
      </div>

      <div className="flex justify-end pt-2">
        <Button 
          size="lg" 
          className="bg-emerald-600 hover:bg-emerald-700 text-white w-full sm:w-auto px-8"
          onClick={handleRunAudit}
          disabled={isLoading}
        >
          {isLoading ? "Starting Audit..." : "Run Security Audit"}
        </Button>
      </div>
    </div>
  );
}
