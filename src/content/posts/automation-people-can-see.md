---
title: "People don't trust automation they can't see"
pubDate: 2026-12-13
description: "Why I built an Automation Dashboard that shows the requester every step, every command and every device their automation touches, and explains failures in plain English. The idea came from Christian Adell's book on designing network automation at scale."
tags: ["network-automation", "nautobot", "observability", "adoption"]
draft: false
---

Here's a pattern I've watched for years. A team builds an automation. It works.
It's faster than doing the job by hand. And people still do the job by hand.

When you ask why, the answer is rarely "it's broken." It's closer to "I don't
know what it's doing." They fill in a form, a spinner turns, and a message says
the job is complete. Complete how? Which devices did it log in to? What did it
change? If something failed, what failed, and what am I supposed to do about it?

When those questions have no answer, the slow manual way wins, because at least
the engineer can see every step of it.

So I built a dashboard that answers them.
**[You can launch the demo here](/demos/automation-dashboard/)**, and it runs in
your browser.

## This isn't just my opinion

The numbers and the research point the same way.

- The Network Automation Forum's
  [2025 State of Network Automation survey](https://storage.googleapis.com/site-media-prod/meetings/NANOG95/5509/20251025_Grundemann_The_2025_State_v1.pdf)
  (681 responses from 58 countries, presented at NANOG 95) found that 44% of
  the barriers to automation were people problems: skills, organization and
  culture. Only 10% were technical.
- Raja Parasuraman and Victor Riley named the problem in 1997:
  [disuse](https://journals.sagepub.com/doi/10.1518/001872097778543886),
  automation that works but gets neglected or under-used. One of the factors
  they list is how visible the automation's state is.
- John Lee and Katrina See wrote the most-cited paper on
  [trust in automation](https://pubmed.ncbi.nlm.nih.gov/15151155/) (2004).
  People rely on automation through trust, and trust matters most when the
  automation is too complex to understand completely.
- The first of Nielsen Norman Group's usability heuristics is
  [visibility of system status](https://www.nngroup.com/articles/visibility-system-status/):
  keep users informed about what is going on, with timely feedback.

## Where the idea came from

The push came from Christian Adell's book,
[*Designing Network Automation at Scale*](https://designingnetworkautomation.com/),
which you can read for free.

Two chapters stuck with me. In the chapter on cultural shift, he describes the
automation that only its authors trust: it gives the right answer, but nobody
else can tell what it did or why, so everyone else routes around it. His fix is
to build transparency in from the start: execution traces, audit logs, clear
error messages, and a way to see what will happen before it happens. The line I
kept coming back to was this one:

> "Trust follows understanding."

The chapter on presentation makes the same point from the user's side. Show
status as the work happens. Turn errors into something a person can act on,
instead of showing them a stack trace. And measure how long it takes before a
requester hears anything at all about their request.

That matched what I'd seen. The reluctance isn't really about automation. It's
about **not being able to see it.** Fix the visibility and you fix a big part of
the reluctance.

## What the dashboard shows

I designed each panel to answer one question a requester actually asks.

| The requester asks | The panel that answers |
| --- | --- |
| How do I start it? | **Launch:** pick the automation, fill in a short form, press Launch. |
| How far along is it? | **Progress:** a ring, the current step and the time elapsed. |
| What is it doing right now? | **What it's doing:** seven steps in plain language, each one marked done, running or waiting. |
| Where did my request go? | **Automation path:** the dashboard, the executor, Nautobot, the site worker, the device and the config vault, each lighting up as the request reaches it. |
| What exactly did it run? | **Live activity:** every command and API call, with the output one click away and secrets masked. |
| Did it work? If not, why? | **Results:** a summary, then one card per problem with what it means and what to do next. |
| What did it touch? | **Network topology:** the devices it logged in to, the neighbors it found, and the links between them. |

Every run also records who launched it, because "who ran this?" is the first
question anyone asks when something changes.

## The design decisions that mattered

**Plain language first, raw detail one click away.** This follows Nielsen
Norman Group's [error-message guidelines](https://www.nngroup.com/articles/error-message-guidelines/):
plain language, no jargon, and constructive advice. An error like
`NetmikoAuthenticationException` means something to me. It means nothing to the
person who requested the change. So each error card says it in plain English
("Couldn't log in to the upstream switch"), explains what that usually means,
and says what to do next. The raw error is still there under **Technical
details**, for the engineer who picks up the ticket.

**Show the commands, hide the secrets.** Showing the real commands is what makes
the dashboard believable. Showing a password or a key would make it dangerous.
The activity feed and the generated config mask every secret.

**Treat failure as part of the demo.** Anyone can make the happy path look good.
The demo has a switch called **simulate a failure**: the upstream switch rejects
the login, the run stops at verification, and the config is held instead of
delivered. The path map turns red at the hop where it broke, and the topology
marks the switch it couldn't log in to. That's the scenario that earns trust,
because it shows the automation telling you the truth when things go wrong.

**End with the topology.** Most automation stops talking when it finishes. This
one ends by drawing the network it worked on. For a requester, that map is the
receipt.

## What it is and what it isn't

This is a demo. It's one self-contained page running a scripted run with sample
data, and it never connects to a real device. The topology comes from a function
that stands in for the backend and returns the same JSON a real run would send.
That was deliberate: it fixes the shape of the data before any real automation
has to produce it.

## What's next

The same screens, fed by real runs from the [NetOps Reference Lab](/lab). First
as recorded runs you can replay on this site, then live.

After that, I want to add the next step in the book: a **preview before execute**
mode, where the dashboard shows what the automation *would* do and waits for
approval before doing it. That's how trust grows in stages. You watch it, then
you approve it, and eventually you let it run on its own.

If you've built automation people didn't use, I'd like to hear what got in the
way. And if you haven't read Christian's book yet, start with the chapter on
cultural shift.

**[Launch the Automation Dashboard](/demos/automation-dashboard/)**
