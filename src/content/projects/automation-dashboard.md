---
title: "Automation Dashboard"
summary: "Launch a config-generation automation and watch every step, command and device it touches, with errors explained in plain English and a topology map at the end."
pubDate: 2026-12-13
tags: ["network-automation", "nautobot", "observability", "demo"]
status: demo
demo: /demos/automation-dashboard/
post: automation-people-can-see
cover: /images/projects/automation-dashboard.jpg
coverAlt: "The Automation Dashboard after a run: a full progress ring, a completed step list and the automation path from dashboard to config vault."
featured: true
---

## Why I built it

People don't trust automation they can't see, so they keep doing the work by
hand. This dashboard shows the requester exactly what their automation is doing
while it does it. The idea came from Christian Adell's book
[*Designing Network Automation at Scale*](https://designingnetworkautomation.com/).
The [full write-up](/posts/automation-people-can-see/) covers the reasoning.

## What you'll see

- **Launch:** pick WRX, WLC or a Catalyst 9K config build, fill a short form and press Launch.
- **Progress:** a ring, the current step and elapsed time.
- **What it's doing:** a plain-language checklist of the seven steps.
- **Automation path:** dashboard → executor → Nautobot → site worker → device → config vault, lighting up hop by hop.
- **Live activity:** every command it runs, with expandable output and secrets masked.
- **Results:** success with the generated config, or errors written for humans. Each error says what it means and what to do next, with the raw error one click away.
- **Network topology:** the devices it logged in to, the neighbors it discovered, and the interfaces between them.

Turn on **Demo: simulate a failure** before launching to see the failure story:
the upstream switch rejects the login, the run stops at verification, and the
config is held instead of delivered.

## How the demo works

It's one self-contained page running a scripted run with sample data. Nothing
connects to a real device. The topology comes from a function that stands in
for the backend and returns the same JSON a real run would.

## What's next

The same screens fed by real runs from the [NetOps Reference Lab](/lab):
first as recorded runs you can replay here, then live.
