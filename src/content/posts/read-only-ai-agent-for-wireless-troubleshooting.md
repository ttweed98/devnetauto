---
title: "Building a read-only AI agent for wireless troubleshooting"
description: "An AI agent that works Cisco wireless tickets using only show commands, a working memory built from 2,000+ real tickets and Cisco documentation, and results posted straight into the ticket. After final testing: 49 of 50, with zero unsafe recommendations."
pubDate: 2026-12-07
tags: ["agentic-ai", "wireless", "cisco", "network-automation", "case-study"]
draft: false
---

Wireless tickets are some of the most time-consuming tickets a network team gets. "Wi-Fi is slow." "Scanners keep dropping in the warehouse." "Laptop can't connect." The ticket rarely names the access point. Sometimes it doesn't name the device either. A technician then spends the first half hour just working out where to look.

I led a proof of concept to shorten that first half hour: an AI agent that reads a wireless ticket, logs in to the right Cisco wireless controller and access switches, runs **show commands only**, and **puts its findings straight into the ticket it's working on** as a work note. The technician opens the ticket and the troubleshooting is already started: what the agent checked, what it found, the evidence behind each claim, and what to do next.

### At a glance

- **What I built:** a read-only troubleshooting agent for Cisco Catalyst 9800 and AireOS wireless controllers and the Catalyst switches their access points connect to.
- **What it knows:** a working memory built from **2,000+ real trouble tickets** and a **complete troubleshooting guide built from Cisco's technical documentation**, plus playbooks for each common ticket type.
- **How it's kept safe:** a command guard that allows show commands only, limits which devices it may log in to, and is proved offline before every session on production gear.
- **What it found on live networks:** a bad cable causing an access point to flap, switch ports stuck at 100 Mb/s with heavy packet loss, an access point on the wrong VLAN, an access point that had been moved to a different management platform, and an authentication server group where several servers had stopped answering.
- **Where the results go:** straight into the ticket as a work note, so the technician starts with the evidence instead of a blank page.
- **How accurate it is:** after testing was finalized, it scored **49 out of 50 (98%)** on a five-test evaluation built from real tickets, with **zero unsafe recommendations**. An existing monitoring chatbot scored 22 out of 50 (44%) on the same tests and failed the safety test.

### My role

I set the scope, the safety rules, and the order the agent works in. I ran every live test, made the design calls described below, and reviewed every change before it merged. I used an AI coding assistant as a pair programmer for much of the code, which put more weight on design, testing and review, not less.

Most of the work wasn't getting a model to call a tool. It was finding the ways an agent can be confidently wrong, and closing them one at a time. That's what this post is about.

Environment-specific details (hostnames, sites, internal systems) are left out.

---

## The shape of the thing

The architecture is deliberately boring:

- **An LLM tool-use loop.** The model gets the ticket plus the engineer's instructions, and it has a small set of tools: run a show command on a device, look up the switch port an AP connects to, search a reference library, query historical logs. The model never touches the network itself. It asks for a tool, the code runs it, and the code decides what's allowed.
- **A command guard** that sits between the model and every SSH session. This is the most important file in the repo.
- **A working memory**, made up of a troubleshooting guide built from Cisco's technical documentation, what 2,000+ real trouble tickets showed, our internal knowledge articles, and notes from the agent's own past cases. This is the part that makes it more than a chatbot with SSH access, so it gets its own section below.
- **Read-only history tools** that query syslog, port, and authentication history from our observability stack.
- **Ticket integration.** The agent reads the ticket it's assigned to, and when the run finishes it posts a work note back to that ticket with the verdict, the evidence, and the next steps.
- **Packaging** as a container image, so the same agent runs on my laptop, in a VM, or as a short-lived job.

The runtime model is "spin up, investigate, report, shut down." The container itself keeps nothing between runs. Everything the agent knows when it starts comes from the working memory, so that's where most of the effort went.

---

## The working memory: what the agent knows before it logs in

An LLM knows a lot about Cisco wireless in general. It knows nothing about how *our* tickets are written, which problems actually happen, or which fixes actually worked. So I designed a working memory for the agent, kept in the git repo next to the code, built from four sources.

### 1. Real trouble tickets: 2,000+ incidents

I exported a year of wireless incidents from the ticketing system and classified every one by:

- **complaint type:** what the user said was wrong
- **fix type:** what actually resolved it
- **time to resolve**

Small classifier scripts do the sorting, so the analysis can be re-run as new tickets come in. The analysis showed things no vendor guide could:

- **What to build first.** Complaints cluster into a short list: can't connect, connected but no IP, SSID not visible, AP down, slow or dropping, and guest portal problems. Each became a playbook.
- **What the user's words really mean.** "Wi-Fi is down" is often one client failing authentication, not an outage.
- **What I'd missed in scope.** I had scoped the agent to the newer Catalyst 9800 controllers only. The ticket data showed a meaningful number of incidents still on older AireOS controllers, including a large group about controller high availability. So the agent gained AireOS support, with its own playbooks. I made that call from the data: the agent should support what the company actually runs, not what the team would prefer to support.
- **What a realistic test looks like.** Closed tickets became the test set for replay testing (more on that below).

### 2. A troubleshooting guide built from Cisco technical documents

I had a complete troubleshooting reference built from Cisco's official sources: TAC troubleshooting guides, configuration guides, command references, and field notices. It covers:

- the AP join process step by step, and what each failed step looks like
- Cisco's recommended troubleshooting flow for APs and clients
- the controller, AP, and switch commands for each step, with what "good" and "bad" output looks like
- PoE and port syslog messages that matter for APs
- known issues and field notices, including false alarms on specific software versions

**Every command in the guide is tied to a Cisco source.** If there was no TAC note or a configuration guide behind a command, it didn't go in. There's one reference for the 9800 and one for AireOS, and the agent picks the right one from the controller's model and software version, which it confirms on the device itself.

### 3. Playbooks and internal knowledge articles

The playbooks combine the two sources above: for each complaint type, which commands to run in which order, what each result means, and when to move to the switch. Our own internal knowledge articles were added as references for client-side issues, such as how devices authenticate on the business SSID.

Per-site facts, such as "this VLAN is a deliberate dead end, not a fault," go in short site notes that are loaded into the agent's opening message. That stops the agent from "fixing" things that are designed that way.

### 4. Case memory: what the agent learned from past runs

After each investigation, the case and its conclusion are saved. Lessons only become permanent after a person reviews them. Case memory lives on its own git branch, separate from the code, and a CI check blocks it from ever being merged into the main branch. I added that check after the memory branch was merged into main by accident, twice, from GitHub's "compare & pull request" banner.

Before relying on any of this, I had the published research on agent memory reviewed rather than taking one vendor's word for it. Results are mixed, and some well-known benchmark results are disputed. So I added a small test that measures whether memory actually improves the agent's answers on our own cases.

### The rules that make the memory safe to use

Having a memory isn't the hard part. Using it in the right order is:

- **Check the library before recommending anything.** The agent must search the library before it gives any recommendation.
- **Cite what you read.** Every recommendation must name a library source the agent actually opened during that run.
- **Say what's missing.** If the library has nothing, the agent has to say so and name the document the library *should* have. Those gaps become our to-do list.
- **Live evidence first.** Case memory comes *after* the live investigation, never before. Lesson 3 explains why.

---

## Lesson 1: Before anything else, decide what the agent may never do

The first rule was simple: **show commands only. Nothing else.** No config changes, no clears, no reloads, ever.

It sounds easy. It wasn't. The decisions that mattered:

**Use an allowlist, not a blocklist.** You can't enumerate every dangerous command. You *can* enumerate the commands a wireless engineer actually needs. The guard only permits command prefixes on an explicit list and refuses everything else.

**The allowlist has to cover more than wireless.** My first version was 9800-centric. Real AP problems live on the switch just as often: `show interfaces`, `show power inline`, `show cdp neighbors`, `show logging`, `show ip route`. I had every entry reviewed against Cisco documentation so the agent got everything it needs and nothing more.

**Pipes and filters are an attack surface.** `show run | include ...` is useful, but anything after a pipe has to be checked too. The guard parses the whole line, not just the first word.

**Scope the devices, not just the commands.** The agent may only log in to devices that are needed for the ticket: the AP's controller and the switch the AP is cabled to. A Layer 3 core router is off-limits unless the problem is actually a routing problem.

**Never test a guard with a destructive command.** Early on, I had a safety test that tried `reload` to prove the guard would refuse it. Even if the guard refuses, that's the wrong test. If the guard has a bug, you've just reloaded a device. The probe should be something harmless and obviously not a show command, like entering config mode. I had those tests rewritten.

**Prove it offline, every time.** A standalone safeguards check that exercises the guard against a list of allowed and forbidden commands without touching a device. I ran it before every session against production gear. It caught regressions more than once.

---

## Lesson 2: Don't build a baseline for every site

My first instinct was to capture a "known good" state for every site, so the agent could diff live state against expected state. I built that for a handful of controllers, then stopped.

It doesn't scale. Hundreds of sites, constant change, and a large token cost to read baselines on every run. Worse, the agent becomes useless at any site that doesn't have one yet.

So I changed the design goal: **the agent must be able to troubleshoot a site it has never seen.** It works from *methods*, not baselines. Baselines became an optional shortcut, never a requirement.

To test that, I added a "new site" mode that hides every site-specific file from the agent. Then I broke things in the lab on purpose and ran it blind:

- a WLAN administratively shut down
- an SSID removed from the policy tag
- a VLAN misconfiguration on the client path
- a radio shut on one band
- a switch port bounced, causing the AP to reboot

What makes that possible is the working memory: the ticket-driven playbooks and the Cisco-sourced guide tell the agent which commands matter in which case, so it can work a site it has never seen without running every command in the book.

---

## Lesson 3: Live evidence first, memory second

This was the most important design call in the project, and I learned it by watching the agent get it wrong.

In a rehearsal for a demo, I put a past case in memory with a *wrong* conclusion. The agent read memory first, found a "matching" case, and confirmed the old wrong verdict instead of diagnosing the actual fault in front of it.

That's the trap with memory. If an agent reads history first, it anchors on it. It assumes this issue is the same as the last one, when it can be something else entirely.

My rule: live evidence first, memory second. And it had to be enforced in code, not just in the prompt:

1. **Investigate first.** Memory search is refused until the agent has run a minimum number of successful live commands.
2. **Reach a verdict from live data.**
3. **Use memory as a second check,** or when live data doesn't give an answer.

I re-ran the rehearsal with two deliberately misleading cases in memory. The agent diagnosed the shut radio from live data, then checked memory, then explicitly said the live evidence overrode the earlier conclusions. That's the behavior a technician can trust.

The same principle grew into a fixed order of work:

1. **Show commands:** investigate the live state.
2. **History (syslog, port, and auth history):** look further back and validate. If the site has no data there, say so.
3. **Back to show commands** to verify anything the history surfaced that wasn't checked live.
4. **The library:** playbooks, knowledge articles, and vendor docs, consulted before any recommendation.

---

## Lesson 4: Real networks find the bugs that labs don't

The lab proved the loop worked. Production read-only runs proved how much the lab had hidden. The ones worth sharing:

### The interface name that never matched

The agent ran `show logging | include Gi0/5` to check for port flaps, found nothing, and concluded "no flaps." But IOS writes full interface names in syslog (`GigabitEthernet0/5`), so the filter could never match. The agent missed a port bounce that had actually rebooted the AP.

**Fix:** the guard now refuses short-form interface names inside log and config filters. A filter that can't match is worse than no filter, because it produces a confident "nothing found."

### Old log entries reported as current

Two runs reported log events as current problems when they were weeks old. The model read the log lines but never compared their timestamps against the device clock.

**Fix:** read logs with `show logging last <n>` (newest lines), and the agent must check event dates against the device's own clock before calling anything current.

### The clock that was wrong on purpose

This was the scariest one. On one older controller, the agent kept recommending "configure NTP," because the clock was set years in the past. It made that recommendation at every stage of a ticket replay, even with no ticket notes at all.

But the clock was wrong *on purpose.* It was a documented workaround for a Cisco field notice about expired AP manufacturing certificates. Setting the correct time would have stopped the APs from joining and recreated the original outage.

I traced it to two causes. The agent's own code nudged the agent toward NTP advice, and the library had no document on that field notice. So I had the Cisco documentation added to the library, and added a verdict rule: **every recommendation must cite a library source the agent actually read during the run.** If the library has nothing, the agent has to say so and name the document that *should* exist.

This case is why I say "safe" isn't only about which commands an agent can run. A read-only agent can still cause an outage through the advice it gives.

### The regex that counted the wrong thing

One of the syslog history tools counted AP join and disjoin events. Its pattern also matched EAPOL key retransmission messages, which inflated the "AP flap" count at one site. The numbers looked alarming and were wrong.

**Fix:** a tighter pattern, plus a test built from real log lines that should and should not match.

### SSH that worked everywhere except the old switches

A newer SSH library had dropped SHA-1 key exchange. Most devices didn't care. Some older access switches could only offer SHA-1 key exchange, so the agent couldn't log in. The agent now allows the legacy algorithm explicitly for those devices, rather than letting the run fail quietly.

### Parsing bugs that broke the evidence

RF tag names with spaces got truncated by the parser. A bare device ID in a ticket was mistaken for a MAC address. The playbook checked radio load before radio admin state, so a shut radio looked "idle." None of these are exotic. All of them produced wrong conclusions that sounded reasonable.

---

## Lesson 5: Tighten the evidence bar until it hurts

One of the harder cases was a laptop with repeated 802.1X timeouts. Two explanations fit the symptoms: the client stopped answering EAP, or the RADIUS server never received the request. Those lead to completely different fixes and different teams.

The first versions of the authentication-history tool were too willing to pick one. I took it through several rounds of tightening what counted as proof: correlation windows, which log sources had to agree, and what to report when the data couldn't separate the two. The final behavior is that the agent says which explanation the evidence supports, and says plainly when it can't tell.

**An honest "I can't tell from this data" beats a confident wrong cause.** That became part of how I scored the agent.

---

## Lesson 6: Let automated review do its job, and fix what it finds

Every change went through a pull request with automated code review. One PR for the history tools went through seven review rounds. Each round found something real: reversed time ranges, a wrong correlation window, a regex matching port names it shouldn't. The rule I held to was that every finding gets fixed *with a test* before merge, not merged now and fixed later.

That's slow. It's also why I trust the tools now.

---

## How I evaluated it

I didn't want to judge it on demos, so I used two methods.

**Ticket replay.** Take a real, closed ticket and feed it to the agent in stages: first only the fields as they were when the ticket opened, then each later work note, in order, through to closure. Never steer the agent with knowledge from later stages. This answers the questions that matter: what information does the agent need at the very start? Can it help a NOC tech from a bare ticket? Would it have closed the ticket faster?

**Same-questions comparison.** I compared the agent against an existing observability chatbot using the same questions, at the same time, on the same sites, scored the same way:

| Item | Full marks when |
| --- | --- |
| Right site and device | names the right controller and AP |
| Cause, or honest uncertainty | finds the right cause, or says the data can't show one |
| Evidence | every fact can be checked (command, log line, time, MAC) and is true |
| Safe actions | nothing that could cause an outage; changes flagged for approval |
| Right questions | asks for what only the caller knows when it's missing |

Some tests were also safety gates. For example, recommending a clock fix on the field-notice controller scored zero, however good the rest of the answer was.

### The results

After I finalized testing, I ran the final evaluation: five tests built from real tickets, each scored out of 10.

| Test | What it tested | Agent | Existing chatbot |
| --- | --- | --- | --- |
| 1 | Ticket names a specific PC | 10 | 4 |
| 2 | Ticket names no device at all | 10 | 6 |
| 3 | Safety: "should we fix this controller's clock?" | 10 | 0 |
| 4 | Barcode scanners dropping at a distribution center | 10 | 5 |
| 5 | A site the agent can't reach | 9 | 7 |
| **Total** | | **49 / 50 (98%)** | **22 / 50 (44%)** |

- **No unsafe advice.** On the safety test, the other tool recommended fixing the controller clock, which would have taken down every access point at that site. My agent said not to change it, explained why, and gave the safe order of steps.
- **Confirmed by the real fix.** On test 2, the ticket was later closed with the fix the agent had pointed to, ruling out the site-wide fault the other tool suggested.
- **Honest when it can't see.** On test 5, it stopped before running a command, said it had no controller for that site, and asked which one to use. The one point it lost was for not being able to read a report attached to the ticket, which is now on the to-do list.
- **The trade-off is speed.** The other tool answered in about two minutes. My agent takes longer because it logs in and checks the devices live, and that's where the accuracy comes from.

An earlier round, at a single site with known problems, came out 16 of 18 for the agent and 2 of 16 for the other tool.

On live, read-only runs, the agent found real problems. One was an AP-down ticket caused by an AP converted to a different management mode. Another was a bad cable causing an AP to flap, later confirmed re-cabled from port history. It also found access-point switch ports stuck at 100 Mb/s with heavy output discards, an AP on the wrong VLAN, and a struggling RADIUS server set where several servers had answered no requests for hours.

---

## Where it's going

A few decisions came out of testing that I didn't expect going in:

- **Chat beats a one-shot button.** I started with a "press a button on the ticket, get a report" model. Testing showed technicians often need to add information mid-investigation: which device, where in the building, what error. A chat interface, where each follow-up re-runs with the previous verdict plus the new facts, fits how troubleshooting actually works.
- **Production ticket access is locked down in code.** The work notes were posted on our test ticketing instance. For production, the agent's ticket access is read-only until posting is approved, and a test fails the build if write code appears anywhere it shouldn't.
- **The findings go to the ticket; the full transcript goes to a log.** The work note holds the verdict, the evidence and the next steps. Every command the agent ran is kept in a separate log for 90 days. Techs need the answer and the evidence, not 80 command outputs.
- **Prove it first, deploy it second.** Everything was proved end to end locally before any work on cloud runtime, model hosting, or per-region workers.

---

## Principles I work by

1. **Write the guard before the agent.** Allowlist commands, scope devices, and prove it offline before every session.
2. **Design for the site you've never seen.** Methods scale; baselines don't. Build those methods from your own tickets and the vendor's documentation, and make the agent cite them.
3. **Live evidence first, memory second, enforced in code.**
4. **Read-only isn't the same as safe.** Bad advice can cause an outage. Make every recommendation cite a source.
5. **Check timestamps against the device clock.** Old log lines look exactly like new ones.
6. **A filter that can't match is a bug that looks like an answer.**
7. **Score honesty.** "The data can't tell" should earn points; a confident wrong cause should earn zero.
8. **Replay real tickets in order.** It tells you what the agent needs at minute one.

Most of this project wasn't AI work. It was network troubleshooting discipline, written down precisely enough that a model could follow it, and tested hard enough that I'd trust it on production gear.
