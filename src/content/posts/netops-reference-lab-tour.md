---
title: "A 27-minute tour of the NetOps Reference Lab"
pubDate: 2026-12-11
description: "My first video: a walkthrough of a network automation lab built on the NAF framework, with Nautobot as the source of truth and every change approved, timed, checked and recorded."
tags: ["network-automation", "nautobot", "naf", "netops-reference-lab", "video"]
draft: false
---

I recorded my first video. It's a walkthrough of the
[NetOps Reference Lab](/lab), the network automation lab I've been building in
the open, and it runs 27 minutes.

<div style="position:relative;aspect-ratio:16/9;border-radius:10px;overflow:hidden;margin:1.5rem 0;">
  <iframe
    src="https://www.youtube-nocookie.com/embed/msKUZOrDr5M"
    title="NetOps Reference Lab: lab tour"
    loading="lazy"
    allow="accelerometer; encrypted-media; picture-in-picture"
    allowfullscreen
    style="position:absolute;inset:0;width:100%;height:100%;border:0;"
  ></iframe>
</div>

That length is on purpose. Short clips are good at showing that something works.
They're bad at showing *how* it works, and the how is the part I care about. This
video is for two kinds of viewer: someone who wants to see how I build automation
before they talk to me, and someone who wants to build something like it
themselves.

## What's in the lab

- **The network:** Arista cEOS on containerlab. Two data center cores and four
  branch sites run BGP today. Every branch is dual-homed to both cores, so either
  core can fail without cutting a site off. A fifth branch is cabled and waiting.
- **The design:** the Network Automation Forum's
  [reference framework](https://reference.networkautomation.forum/), block by
  block: intent, executor, collector, observability, orchestrator and presentation.
- **The source of truth:** Nautobot holds the intent, and Golden Config renders
  every router's configuration from it through templates kept in Git.
- **The services a real network needs:** Vault for secrets and certificates,
  TACACS+, NTP, syslog over TLS, DNS, DHCP and 802.1X.
- **The evidence:** one dashboard showing every check as green, red or grey.
  Grey never counts as healthy: no reading is not the same as a good reading.

## How a change works

This is the part I'd most like people to watch (it starts at 23:02). A change
isn't a script someone runs. It's a workflow:

1. A person approves it by typing the run ID, not by clicking a button.
2. It goes on with a timer: if it isn't confirmed within two minutes, the router
   rolls itself back.
3. It's checked three ways before it's called done.
4. Every step lands in a run record kept in Git: what changed, who approved it,
   and what each check found.

The video doesn't hide the rough edges. At one point I run a command from the
wrong folder and get an error. I left it in, because it shows the lab is real.

## Chapters

- 0:00 What this lab is and why I built it
- 3:09 The evidence dashboard
- 5:32 The lab write-up and diagram
- 7:12 The NAF framework
- 9:50 The network: two cores, five branches, BGP
- 12:43 Source of truth: Nautobot
- 15:25 Intended configs and backups in GitHub
- 16:37 Services: secrets, AAA, DNS, DHCP, logging
- 20:24 Built to published standards
- 23:02 Making a change: run records and config plans

## What's next

Video 2 is the demo: branch 5 added in Nautobot and brought up end to end, from
intent to generated config to a green BGP session on the dashboard, without
typing a line of config on the router.

The code is public on
[GitHub](https://github.com/ttweed98/netops-reference-lab), and build progress is
on the [lab page](/lab). If you build something like it, I'd like to hear how
you did it.
