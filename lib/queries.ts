// Two GraphQL queries replace about 18 REST calls per profile. test/queries.test.ts checks them against GitHub's schema.
export const PROFILE = /* GraphQL */ `
query Profile($login: String!, $merged: String!, $all: String!, $reviews: String!, $issues: String!) {
  owner: repositoryOwner(login: $login) { __typename login }
  user(login: $login) {
    id login name avatarUrl bio websiteUrl createdAt
    pinnedItems(first: 6) { totalCount nodes { ... on Repository { name owner { login } } } }
    contributionsCollection { contributionCalendar { weeks { contributionDays { date contributionLevel } } } }
    repositories(first: 100, ownerAffiliations: [OWNER], privacy: PUBLIC, orderBy: { field: PUSHED_AT, direction: DESC }) {
      nodes {
        name isFork diskUsage stargazerCount forkCount description homepageUrl createdAt pushedAt
        primaryLanguage { name } licenseInfo { key } pages: ref(qualifiedName: "refs/heads/gh-pages") { id }
      }
    }
  }
  merged: search(type: ISSUE, query: $merged, first: 50) {
    issueCount
    nodes { ... on PullRequest { title url additions deletions changedFiles repository { nameWithOwner stargazerCount } } }
  }
  all: search(type: ISSUE, query: $all, first: 1) { issueCount }
  reviews: search(type: ISSUE, query: $reviews, first: 1) { issueCount }
  issues: search(type: ISSUE, query: $issues, first: 1) { issueCount }
}`;

/** Commits and releases for up to four repos in one request. Names travel as variables, never inside the query text. */
export const reposQuery = (n: number) => /* GraphQL */ `
query Repos($login: String!, $id: ID!, ${Array.from({ length: n }, (_, i) => `$n${i}: String!`).join(', ')}) {
  ${Array.from({ length: n }, (_, i) => `r${i}: repository(owner: $login, name: $n${i}) { ...Deep }`).join('\n  ')}
}
fragment Deep on Repository {
  releases(first: 1) { totalCount }
  defaultBranchRef { target { ... on Commit { history(first: 100, author: { id: $id }) { nodes { messageHeadline authoredDate parents(first: 1) { totalCount } } } } } }
}`;
