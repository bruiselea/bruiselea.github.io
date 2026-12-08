export const blogGenres = {
  "3d-printing": "3Dプリント",
  "app-development": "アプリ開発",
  "3d-modeling": "3Dモデリング",
  electronics: "電子工作・ガジェット",
  "picture-books": "絵本",
  notes: "雑記",
} as const;

export const blogGenreIds = Object.keys(blogGenres) as (keyof typeof blogGenres)[];
