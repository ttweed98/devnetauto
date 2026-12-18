---
title: "From a form to a working switch: the Automation Dashboard on a real lab"
pubDate: 2026-12-18
description: "The Automation Dashboard, now wired to a real lab. A requester fills in a form for a new access switch. Nautobot records the intent, the switch shows the diff, a person approves it, and the network proves it worked. Nobody types CLI or edits Nautobot by hand."
tags: ["network-automation", "nautobot", "github-actions", "observability", "video"]
draft: false
---

A few days ago I wrote that [people don't trust automation they can't
see](/posts/automation-people-can-see/), and I shared a demo dashboard that runs
on sample data in your browser. Several people asked the same question:
*what does that look like on a real network?*

This is the answer. Same dashboard, now connected to real switches, a real
source of truth and a real pipeline.

<div style="position:relative;aspect-ratio:16/9;border-radius:10px;overflow:hidden;margin:1.5rem 0;">
  <iframe
    src="https://www.youtube-nocookie.com/embed/xyEe2wSeCgA"
    title="Spin up a new access switch from a form"
    loading="lazy"
    allow="accelerometer; encrypted-media; picture-in-picture"
    allowfullscreen
    style="position:absolute;inset:0;width:100%;height:100%;border:0;"
  ></iframe>
</div>

## The story in one paragraph

A new access switch is racked and cabled, but it's blank, and the laptop plugged
into it can't reach anything. A requester fills in a form: hostname, management
IP, uplink port, VLANs and the host port. From there, the automation records the
request in Nautobot, builds the config from it, and asks the switch what would
change. A person approves that exact change. It's pushed, and the network has to
prove it worked before anyone calls it done. The last check is the laptop
pinging its gateway.

## What's in the lab

Everything runs on one small Intel NUC, in WSL with Docker.

| Piece | Its job |
| --- | --- |
| **The dashboard** | Where the requester asks for the switch and watches it happen |
| **A small event service** | Launches the pipeline, holds the GitHub login, and streams progress back to the page |
| **Nautobot** | The source of truth: what the network *should* look like |
| **GitHub Actions on a self-hosted runner** | The pipeline: ordered steps, logs and an audit trail |
| **A GitHub issue** | The approval record: who approved which change, and when |
| **Nornir, NAPALM and Jinja2** | Render, diff, push and verify |
| **containerlab with Arista cEOS** | A distribution switch, an existing access switch, the new blank one and a test laptop |

The browser never holds a token. The Launch button calls the small service on
the NUC, and that service holds the GitHub login.

## The eight steps

1. **Validate the request.** Before touching anything, it checks that the site
   and VLANs exist, the host VLAN is carried on the trunk, the uplink port is
   free, the IP isn't used elsewhere, and the new switch answers.
2. **Record the intent in Nautobot.** The switch is created as *Planned*, with
   its IP, interfaces and the cable to the distribution switch. From here on,
   everything is built from Nautobot, not from the form.
3. **Render the config.** One template for the access-switch role, with the
   values filled in from Nautobot.
4. **Show the diff.** The candidate config goes into an EOS config session, and
   the switch reports what would change. Then the session is thrown away, so
   nothing has been committed.
5. **Wait for approval.** The dashboard shows two boxes, each with a Copy
   button: **Commands to push** and **What will change**. The same details go
   into a GitHub issue. A person approves, and their name and the time are
   recorded.
6. **Push.** Before it pushes, it checks that the diff is still the one that was
   approved. If anything changed in between, it refuses.
7. **Verify.** Five checks: the uplink is up, LLDP shows the cable lands where
   Nautobot says, the VLANs are on both ends of the trunk, the host port is in
   the right VLAN, and the laptop can ping its gateway.
8. **Done.** Only now does Nautobot move the switch from *Planned* to *Active*.

The whole run takes about a minute, plus however long the approver takes.

## The design decisions that mattered

**The form writes Nautobot, and the pipeline reads Nautobot.** The form is a
friendly front door to the source of truth, not a way around it. Nobody edits
Nautobot by hand, and nobody types CLI on the switch.

**The diff comes from the switch, not from my code.** The switch is the
authority on what will change. On a blank switch the diff is the whole build.
On a rerun it shows only what's different, often one line or nothing at all.

**What you approve is what gets pushed.** The approval is pinned to the diff, so
there are no surprises between approval and push.

**Verify the outcome, not the push.** A push that returns OK isn't success. A
user on the network is success. That's why the last check is a ping from the
laptop's point of view.

**Fail in plain English.** I tested this by giving the host port the wrong
VLAN. The push succeeds, and a config-only pipeline would have called that a
win. Here the gateway check fails and says why: the laptop is addressed for
VLAN 10, but Nautobot put the port in VLAN 20, so fix the request and run it
again. Run it again and the diff is a single line.

**Planned only becomes Active after the network proves it.** Nautobot never
claims something the network hasn't confirmed.

## What it is and what it isn't

It's one automation (a new access switch) on one site, with one vendor (Arista
cEOS) and one approver, in a lab, with lab passwords. The pattern is general.
The template isn't.

There's no rollback, because there's nothing to roll back to on a brand-new
switch. Rollback matters for changes to existing devices, and that's the next
lab.

The lab's code lives in a private repository, because it runs a self-hosted
GitHub runner and I don't want strangers able to run code on my machine. I'm
happy to walk through any part of it.

## What's next

In my last post I said I wanted a **preview before execute** step, where you see
what the automation would do and approve it first. That's now in: the commands
and the diff are on screen, and copyable, before anyone clicks Approve.

The next build goes further: a reusable change workflow for **existing**
devices, with pre-checks, a backup, a change record, approval, post-checks and
automatic rollback if the network gets worse.

A commenter on my last post made a point I'm taking into that build: next to
each proposed command, show the output that made the automation decide to run
it. Engineers want the why as much as the what.

If you've wired automation to a real network and had to win people over, I'd
like to hear what worked for you.
