import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    // Set draft: true to keep a post out of the build / lists.
    draft: z.boolean().default(false),
    // Optional: where the syndicated copy lives, e.g. a LinkedIn post URL.
    canonicalUrl: z.string().url().optional(),
  }),
});

// Projects: one Markdown file per project in src/content/projects/.
// Pages are built from these at /projects and /projects/<file-name>/.
const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    // One or two sentences: shown on the card and under the title.
    summary: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    // demo: runs in the browser | replay: plays back a recorded real run
    // lab: a live lab or tool | case-study: write-up only | building: in progress
    status: z.enum(['demo', 'replay', 'lab', 'case-study', 'building']),
    demo: z.string().optional(),      // e.g. /demos/automation-dashboard/
    link: z.string().optional(),      // a page on this site, e.g. /lab
    video: z.string().url().optional(),
    repo: z.string().url().optional(),
    post: z.string().optional(),      // slug of a related post in src/content/posts
    cover: z.string().optional(),     // image path under public/, e.g. /images/projects/x.jpg
    coverAlt: z.string().optional(),
    featured: z.boolean().default(false), // featured projects show on the home page
    draft: z.boolean().default(false),
  }),
});

export const collections = { posts, projects };
