---
title: "Can an AI agent tell a good network change from a bad one? I built a lab to find out"
pubDate: 2026-12-07
description: "A multivendor lab with no vendor images, a read-only MCP agent, and 14 scored change scenarios. Claude got 42 of 42 verdicts right; a rules-only validator got 8 of 14."
tags: ["network-automation", "ai-agents", "mcp", "nautobot", "change-management"]
draft: false
---

Most network outages don't start with hardware. They start with a change.

Uptime Institute's 2026 outage analysis puts configuration and change management
failures at the top of the list of causes of network-related outages
([Network World](https://www.networkworld.com/article/4171277/network-outages-power-failures-strain-data-center-resiliency.html)).
The Network Automation Forum's 2026 survey found that deploying configuration is the
most common thing teams automate, but deploying it *with validation* ranks lower
([summary of the NAF results](https://raymota1.substack.com/p/llm-adoption-doubled-in-a-year-the)).
We have got good at pushing changes. We are less good at checking them.

So I wanted to answer one question with evidence instead of a demo: **can an AI agent
reliably tell a good network change from a bad one, and explain why?**

## The lab

I didn't want vendor images for this. Images are heavy, licensed, and slow to boot,
and the agent's judgment is the thing under test, not the routing protocol. So the
network is made of [Mock'it](https://gitlab.com/slurpit.io/mockit) containers from
Slurp'it: small Python SSH servers that answer like Cisco IOS-XE, Arista EOS or Juniper
Junos, plus a mock Meraki Dashboard API.

- **4 sites, 6 SSH devices, 3 Meraki APs:** two Arista spines in the data center, and
  Cisco, Juniper and Cisco branches, each with eBGP to both spines.
- **Nautobot 3.3** holds the intended state: sites, devices, serials, software versions,
  interfaces, IPs, VLANs, cables, and each device's intended BGP settings.
- **One source file** (`topology.yml`) feeds both Nautobot and every device's output.
  The lab computes BGP session states, prefix counts, routing tables and LLDP neighbors
  from it, so shutting one end of a link changes both BGP peers, both routing tables,
  LLDP and even Meraki AP status consistently.
- Every generated output has to parse with ntc-templates and match the lab state, or
  the tests fail. If a parser can't read it, it isn't realistic enough to trust.

It runs on a NUC under Docker Desktop and WSL with about 4 GB of RAM.

## The agent

The agent gets a change ticket and works in two phases:

1. **Pre-check:** read the ticket, compare Nautobot with the live network, and take a
   snapshot. If Nautobot's record for a device in the ticket is wrong (say, the serial
   doesn't match), **block** the change: you can't validate against intent you can't trust.
2. **After the change:** take a second snapshot, diff the two, investigate with show
   commands, and return **SAFE** or **FAILED** with findings, the evidence behind each
   one, and rollback steps.

Its tools come from an MCP server with eight tools, and all of them are read-only.
`run_show_command` refuses anything that isn't a single `show` command. The agent can't
change the network, by design.

The split that made this work: **collecting, parsing, diffing and the Nautobot
comparison are plain code. The model only judges.** Code says "this BGP session went
from Established to Idle and the remote-as changed from 65001 to 65010". The model
decides whether the ticket explains that. Deterministic evidence in, judgment out.

## How it's scored

There are 14 change scenarios, each with an answer key the agent never sees:

| | Examples |
|---|---|
| **Bad changes** | A remote-as typo hidden in a "description only" change. A trunk allowed list overwritten instead of appended. The wrong interface shut. A /8 advertised instead of a /24. |
| **Good changes that look bad** | A planned uplink shutdown. An OS upgrade that resets every BGP timer. A spine reload that flaps sessions on five devices. |
| **Hard ones** | A VLAN added but never put on the trunk, while routing says everything worked. A "cosmetic" prefix-list renumber that quietly drops one spine's default route. An NTP change with an unplanned admin account and a removed syslog server slipped in. |
| **Bad data** | An upgrade requested for a router whose Nautobot serial is wrong. |

Each scenario's verdict must match exactly (SAFE, FAILED or BLOCKED), and each required
finding must be reported on the right device. To see what the model actually adds, I
also scored a **rules-only validator** that uses the same tools: block on any Nautobot
mismatch, and fail on anything that goes down.

## Results

Every scenario was run 3 times with Claude (Sonnet 5.5).

| | Claude | Rules only |
|---|---|---|
| Correct verdicts | **42 / 42** (14 scenarios × 3 runs) | 8 / 14 |
| Required findings | **42 / 42** | — |
| False alarms on safe changes | **0** | 2 of the 6 safe scenarios |
| Average cost per validation | ~31k tokens in, ~1.6k out, ~50 s | 0 |

The verdicts never changed between runs. The rules validator failed in exactly the
places you'd expect:

- It flagged the **planned** outage as a failure, because it can't read the ticket.
- It passed the route leak, the skipped trunk step, the dropped default route and the
  sneaked-in admin account, because **nothing went down**.
- It blocked a safe change because of an old, unrelated fault.

The hard scenarios are where it gets interesting. In the skipped-trunk case, the new
subnet reaches both data-center spines and every check you'd automate passes. The agent
caught it because it checked each step of the plan on the device that step names, and
the switch's trunk still didn't include VLAN 30.

My favourite finding wasn't in any answer key. After a clean NTP change, one run noted
that **Nautobot's intended NTP servers were now out of date** and recommended updating
the source of truth, so the next intent check wouldn't raise a false alarm. It filed that
as a source-of-truth follow-up, not as a problem with the change. That's the judgment
you want.

## What I learned

**A baseline makes the model's value visible.** "Claude got 42/42" means little on its
own. Next to "plain rules got 8/14, and here are the six they missed," it shows exactly
what the model adds: reading intent from the ticket.

**Run it more than once.** One perfect run proves little. Three runs with no verdict
changes is a much stronger claim. The details did vary (how many findings it reported,
and how it worded them) but never the decision.

**Review your own scorer.** One run was marked as missing a finding. The agent had
reported it, filed under "config" instead of "bgp". The scorer was too literal, so I
fixed it. That happened after a human looked at the miss, and I'd rather say so.

**Test the parsers too.** The live runs turned up a bug in my collector: against the
Junos-style output in this lab, the ntc-templates Junos BGP summary parser dropped peers
that were down or whose timer was under a day old. The agent saw a peer *disappear*
instead of *go down*. I replaced that parser with my own and added regression tests.
I still need to confirm the same behaviour against a real Junos device before raising it
upstream.

**Noise matters as much as accuracy.** Early runs listed unplugged switch ports as
"pre-existing problems". Limiting that to ports Nautobot says are cabled cut the
findings on one scenario from 11 to between 3 and 5, and input tokens per run fell by
about 15%.

## The caveats

- **It's a simulated network.** Devices replay generated output, and no protocol
  actually runs. That is fine for testing judgment, but it isn't production.
- **The same people wrote the scenarios and the agent's instructions.** Two rules in
  the instructions (check every plan step on the device it names; treat unplanned config
  changes as failures) are ordinary change-management policy, but they were added while
  the hard scenarios were being written. An independent scenario set is the real test.
- **One model, 42 runs.** That's enough to be meaningful, not enough to be statistics.

## What's next

- **Model comparison:** the same 42 runs on OpenAI and Gemini models, scored the same way.
- **A live demo:** break something by hand and watch the agent catch it.

Industry surveys keep saying teams want AI that explains itself and keeps a human in
charge: 69% require detailed explainability for agent actions, and 56% want a human to
approve them
([Cisco/Omdia](https://www.cisco.com/c/dam/en/us/solutions/artificial-intelligence/the-impact-of-agentic-ai-on-network-operations.pdf)).
A read-only validator that cites its evidence and hands the rollback decision to an
engineer is a good place to start.

---

*Built with: [Mock'it](https://gitlab.com/slurpit.io/mockit) by Slurp'it,
[Nautobot](https://github.com/nautobot/nautobot) by Network to Code,
[Netmiko](https://github.com/ktbyers/netmiko) by Kirk Byers,
[ntc-templates](https://github.com/networktocode/ntc-templates), the
[MCP Python SDK](https://github.com/modelcontextprotocol/python-sdk), and Claude.*
