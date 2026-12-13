---
title: "Region data you can't trust: how the sync decides where a site belongs"
description: "Part two of fixing a CMDB I didn't own. Deriving region from country was the headline. This is the detail underneath it: business units with different region models, a field that lied, one country split across two regions, and the config-context design that kept every site on the right configuration."
pubDate: 2026-12-09
tags: ["nautobot", "source-of-truth", "servicenow", "config-context", "golden-config"]
draft: true
---

In the last post I told the short version: the region field in our CMDB couldn't be trusted, the owners weren't going to fix it, so I moved the fix into the sync and derived each site's region from its country instead.

That's true, and it's the headline. But "derive it from country" is the 80% answer, and the remaining 20% is exactly where configurations go wrong. This post is the detail underneath -- the decisions that actually made the region data usable, and the design in Nautobot that turns a site's region into the right DNS, NTP, logging and AAA servers on every device there.

## Why region matters at all

Some of the business units I support scope their infrastructure by region. A switch in the Americas points at one set of RADIUS servers, logging collectors and NTP sources; the same switch in Europe points at another. In Nautobot, that's what config contexts are for: you attach a block of data to a scope, and every device in that scope inherits it when Golden Config renders its intended configuration.

So "which region is this site in?" isn't a reporting question. Get it wrong and the device gets a configuration that is perfectly valid, renders without an error, and points at the wrong servers. Nothing fails loudly. Authentication just quietly goes to the far side of the world, or doesn't work at all.

## How it used to work

It took three rounds to get here, and the first two are worth describing because a lot of teams are still sitting in one of them.

**Round one: hardcoded site lists.** The original config contexts listed every site by name. Region A's context named every Region A site; Region B's named every Region B site. It worked on day one. After that, every new site was a manual edit, every closed site was a stale entry, and nobody was quite sure the lists were complete.

**Round two: regions as locations.** I created the regions as real locations in Nautobot and scoped the config contexts to the region instead of to a list of sites. Far better -- add a site under the right region and it inherits everything. But someone still had to put each new site under the right region by hand, so the original problem had only moved.

**Round three: let the sync place the site.** Sites already flowed in from the CMDB through our ServiceNow sync. If the sync could work out a site's region reliably, new sites would land in the right place with nobody touching them. That's where the real work was.

## Problem one: "region" isn't one answer

The first surprise was that region doesn't mean the same thing across the business.

One business unit runs four regions: Americas, Europe, APAC North and APAC South. Another runs only two: Americas, and Europe -- where "Europe" in practice means everything that isn't the Americas, because that's where its shared services live. The rest don't scope configuration by region at all.

So a single global country-to-region table was never going to be enough. A site in Thailand belongs to APAC South for the first unit and to "Europe" -- really, "not the Americas" -- for the second. The question the sync has to answer isn't "what region is Thailand in?" It's "what region is Thailand in *for this business unit*?"

## Problem two: the field that's supposed to say it

Each business unit did have a field in the CMDB meant to hold its region. They just weren't the same field, and they weren't equally honest.

For the four-region unit, the field was mostly right. For the two-region unit, it held values that matched no region that unit uses at all -- combined codes from an older regional model, Middle East sites labelled with something that wasn't Europe or the Americas, an Asian site carrying a value that only made sense for a different part of the company. Meanwhile the CMDB's own location region used a third naming scheme ("AMER" where the business said "AME"), and at a level too coarse to tell APAC North from APAC South.

Three sources, three vocabularies, none of them complete.

## Problem three: one country, two regions

Then there was the case that broke the simple model outright. For the four-region unit, China had sites in both APAC North and APAC South -- 21 of 22 in South, one in North.

A country-to-region map can't express that; it gives one answer per country. And the sync, given conflicting answers, would take whichever it saw first -- which means the result depended on record order, not on anything true.

I made a deliberate call: all China sites go to APAC South. It's right for 21 of 22, and the one exception is now a single known, documented thing rather than a coin flip on every sync. One explicit exception beats a mapping that's right by accident.

## The resolution

Here's what the sync and Nautobot do now.

### 1. A region hierarchy that inherits

Regions are locations with parents and children:

```text
Americas
├── North America
└── Latin America
Europe
└── Middle East & Africa
APAC
├── APAC North
└── APAC South
```

Config contexts scoped to a parent apply to every child, so a context written once for Europe also covers Middle East & Africa. Sites always land on the most specific child, and inheritance carries the parent's data down. Adding a sub-region later means adding a child location, not rewriting contexts.

### 2. A fixed order of trust

For each site, the sync works through the sources in a set order:

1. **The business unit's own region field -- if it holds a value that unit actually uses.** A value from a region model the unit doesn't have is treated as empty, not as truth.
2. **Otherwise, the country.** A country-to-region map, versioned in Git next to the sync code, gives the answer. That also covers new sites in countries we've never seen before.
3. **Known exceptions are written down,** like the China decision, so they're visible in review instead of buried in record order.

The map itself is plain data:

```json
{
  "THA": { "region": "APAC", "sub_region": "APAC South", "country_name": "Thailand" },
  "MEX": { "region": "Americas", "sub_region": "Latin America", "country_name": "Mexico" }
}
```

Because it lives in Git, changing where a country lands is a reviewed pull request with a history, not an edit someone makes in a UI and forgets.

### 3. A default for the data you can't trust

For the two-region unit, I stopped trying to make the region field tell the truth. Its configuration is split into a context scoped to the Americas and a default context for the same unit with no location scope at all. In Nautobot, contexts merge in order of weight, so the region-specific one carries the higher weight and wins for any site that really is in the Americas; every other site falls through to the default.

That turns "the data is wrong" into "the data only has to be right about one thing" -- whether a site is in the Americas -- and that one thing is easy to get right from the country.

A practical warning if you build this yourself: when two contexts carry the *same* weight, Nautobot breaks the tie by name. Make the weights differ on purpose, or a well-meaning rename can quietly flip which one wins.

## What changed

New sites now land in the right region on sync, with no manual placement. Config contexts no longer name individual sites, so they don't go stale. And the rules for where a site belongs are written down -- in a map, an order of trust and a short list of exceptions -- instead of living in one engineer's head.

It isn't finished. The CMDB still holds the same inconsistent values, and the right long-term fix is still upstream: one documented region field per business unit, with validation that rejects values the unit doesn't use. But the configuration on our devices no longer depends on that happening.

## What I'd tell someone facing the same thing

- **Ask "for whom?" before "what region?"** If business units scope differently, the mapping has to know which unit it's answering for.
- **Treat invalid values as missing, not as data.** A value from a model the unit doesn't use is worse than an empty field, because it looks like an answer.
- **Make the trust order explicit.** Own field, then derived field, then a written exception. Never "whichever the sync saw first."
- **Put the mapping in Git.** If it changes what configuration a device gets, it deserves a review and a history.
- **Design for the data you have.** Where a source can't be trusted, shrink what it has to be right about, then let a default handle the rest.

The previous post ended on the line that the data is the hard part, not the automation. This is what that looks like in practice: not one clever fix, but a dozen small, written-down decisions about which source to believe and what to do when none of them are right.
