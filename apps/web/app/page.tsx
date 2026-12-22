"use client";
import { useState } from "react";
import Graph from "./graph-tool";
import Physics from "./physics-tool";
import Data from "./data-tool";

const tools = { Graphing: Graph, Physics, "Data Analysis": Data };
type Tool = keyof typeof tools;

export default function Home() {
  const [active, setActive] = useState<Tool>("Graphing");
  return (
    <main className="mx-auto max-w-5xl p-4">
      <h1 className="text-2xl font-bold">GraphSmart</h1>
      <nav className="my-4 flex flex-wrap gap-2">
        {(Object.keys(tools) as Tool[]).map((name) => (
          <button key={name} onClick={() => setActive(name)} aria-pressed={active === name}
            className={active === name ? "bg-blue-600! text-white" : ""}>
            {name}
          </button>
        ))}
      </nav>
      {/* All tools stay mounted so switching tabs keeps what was typed */}
      {(Object.entries(tools)).map(([name, Component]) => (
        <section key={name} hidden={active !== name}><Component /></section>
      ))}
    </main>
  );
}
