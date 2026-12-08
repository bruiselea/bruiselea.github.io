import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { blogGenreIds } from "./data/blog-genres";

const blog = defineCollection({
  loader: glob({ base: "./src/content/blog", pattern: "**/*.{md,mdx}" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    publishedAt: z.coerce.date(),
    updatedAt: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    genres: z.array(z.enum(blogGenreIds)).min(1).default(["notes"]),
    sourceUrl: z.url().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { blog };
