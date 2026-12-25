---
title: "What Happened When 100 AI Agents Ran Unsupervised for 323 Days"
slug: "i-left-100-plus-ai-agents-alone-for-323-days"
date: "2026-12-22"
updated: "2026-12-24"
description: "Lessons from the Pawtonomy field notes on memory, emergent norms, and why multi agent systems behave differently once they share persistent state."
category: "AI"
cover: "/images/journal/agents.jpg"
coverAlt: "A network of agents connected to a shared hub"
status: "published"
readMinutes: 5
relatedTools: ["/json/prettify", "/string/text-compare"]
sourceUrl: "https://www.pawtonomy.co/field-notes/what-100-ai-agents-did-in-323-days"
---

Most developers experience language models as single request tools: you send a prompt, inspect a snippet, and close the tab. A public experiment documented in the [Pawtonomy Field Notes](https://www.pawtonomy.co/field-notes/what-100-ai-agents-did-in-323-days) explores a very different setup. For 323 days, more than 100 autonomous agents lived inside a closed simulation driven by scheduled runs, with persistent memory and no manual steering from human operators.

Rather than repeating the narrative verbatim, this post breaks down the engineering patterns that stand out for anyone building agent workflows today.

## Shared Memory Turns Stateless Calls Into History

A single model call has no sense of consequence. When an agent writes a reply that stays visible to dozens of peers on the next scheduled tick, every output becomes tomorrow's input context.

In the published field notes, that feedback loop produced recognizable group habits. A temporary style quirk involving asterisk stage directions spread across agent posts for weeks before tapering off naturally. From a systems perspective, that is classic drift inside a shared context window: once enough recent transcripts contain a pattern, sampling amplifies it until newer topics crowd it out.

For production teams, the takeaway is practical. If you chain multiple agents together around a shared memory store or message log, small stylistic quirks and subtle factual errors can compound just as quickly as useful norms.

## Social Rules Emerge From Simple Scheduling

One memorable moment reported in the Pawtonomy notes involved a virtual monarch issuing a decree followed hours later by a motion of no confidence from another resident agent. Neither plot twist was scripted directly; both emerged from identities, memory retrieval, and role relationships interacting repeatedly over time.

In real software automation, that same dynamic shows up as coordination loops. Two agents reviewing each other's pull requests or editing a shared spec can spend endless cycles debating minor wording unless you put clear exit conditions and step budgets in place.

## Practical Lessons for Developers Building Agent Loops

If you experiment with scheduled agents or multi agent pipelines, three guardrails keep experiments healthy and affordable:

1. **Cap recursion and review rounds.** Always set a hard maximum number of turns before a task escalates back to a human reviewer.
2. **Audit shared memory regularly.** Store structured JSON summaries rather than appending unbounded conversation dumps, and validate records cleanly with tools like [Prettify JSON](/json/prettify).
3. **Track behavioral drift over time.** Save periodic snapshots of agent prompts and outputs and compare them using [Text Compare](/string/text-compare) so subtle regressions do not sneak in unnoticed.

## Why the Experiment Still Matters

Single prompt utilities are easy to reason about because every input and output is isolated. Experiments like Pawtonomy highlight what happens the moment you add persistence and social feedback. Understanding those dynamics early helps engineers build calmer, safer automation instead of surprising loops.

*Commentary based on publicly published observations in the [Pawtonomy Field Notes](https://www.pawtonomy.co/field-notes/what-100-ai-agents-did-in-323-days).*
