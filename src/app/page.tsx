import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen">
      <header className="flex h-16 items-center px-4 border-b border-border/50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="flex items-center space-x-2 font-bold text-xl text-primary">
          <span className="text-emerald-500">🛡️</span>
          <span>ChainGuard AI</span>
        </div>
        <div className="ml-auto flex items-center space-x-4">
          <Link href="/login">
            <Button variant="ghost">Log in</Button>
          </Link>
          <Link href="/dashboard">
            <Button>Get Started</Button>
          </Link>
        </div>
      </header>
      
      <main className="flex-1 flex flex-col items-center justify-center text-center px-4 py-24">
        <div className="max-w-3xl space-y-8">
          <div className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-sm text-emerald-400">
            <span className="flex h-2 w-2 rounded-full bg-emerald-500 mr-2 animate-pulse"></span>
            Production-grade Smart Contract Security
          </div>
          
          <h1 className="text-5xl font-extrabold tracking-tight sm:text-6xl text-foreground">
            Audit your smart contracts in <span className="text-emerald-500">30 seconds</span>.
          </h1>
          
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            The Snyk of smart contracts. Paste your Solidity code and get a production-grade security audit from an ensemble of specialized AI agents. No waitlist. No $20k invoice.
          </p>
          
          <div className="flex justify-center space-x-4 pt-4">
            <Link href="/dashboard">
              <Button size="lg" className="h-12 px-8 text-lg bg-emerald-600 hover:bg-emerald-700 text-white">
                Start Free Audit
              </Button>
            </Link>
            <Link href="https://github.com/nagarekhushi04/white-belt-level-1" target="_blank">
              <Button size="lg" variant="outline" className="h-12 px-8 text-lg border-border hover:bg-muted">
                View on GitHub
              </Button>
            </Link>
          </div>
        </div>
      </main>

      <footer className="py-6 md:px-8 md:py-0 border-t border-border/50">
        <div className="container flex flex-col items-center justify-between gap-4 md:h-24 md:flex-row text-center md:text-left">
          <p className="text-sm text-muted-foreground leading-loose">
            Built by <span className="font-semibold text-foreground">ChainGuard AI</span>. 
            Powered by Next.js 15, Prisma, and Gemini 1.5 Pro.
          </p>
        </div>
      </footer>
    </div>
  );
}
