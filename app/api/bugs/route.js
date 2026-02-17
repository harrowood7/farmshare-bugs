const GRAPHQL_URL = "https://api.linear.app/graphql";

const BUG_LABEL_ID = "d2570691-23b3-4bd2-b693-48a492bf8cf7";
const SUPPORT_TEAM_ID = "3b9aee92-192d-47b8-a2d4-8ff39fcafaf8";
const PRODUCT_TEAM_ID = "39f20970-2166-4bf6-99fb-2fee512843f7";
const SENTRY_TEAM_ID = "dbd6b8c8-2229-47c1-becc-ed81c3abc569";

async function linearQuery(query, variables = {}) {
  const res = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: process.env.LINEAR_API_KEY,
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) {
    throw new Error(`Linear API error: ${res.status}`);
  }
  return res.json();
}

const ISSUE_FIELDS = `
  identifier
  title
  priority
  priorityLabel
  state { name type }
  creator { name }
  assignee { name }
  createdAt
  completedAt
`;

export async function GET() {
  try {
    const query = `
      query {
        supportBugs: issues(
          filter: {
            team: { id: { eq: "${SUPPORT_TEAM_ID}" } }
            labels: { id: { eq: "${BUG_LABEL_ID}" } }
          }
          first: 250
          orderBy: createdAt
        ) {
          nodes { ${ISSUE_FIELDS} }
        }
        productBugs: issues(
          filter: {
            team: { id: { eq: "${PRODUCT_TEAM_ID}" } }
            labels: { id: { eq: "${BUG_LABEL_ID}" } }
          }
          first: 250
          orderBy: createdAt
        ) {
          nodes { ${ISSUE_FIELDS} }
        }
        sentryBugs: issues(
          filter: {
            team: { id: { eq: "${SENTRY_TEAM_ID}" } }
            labels: { id: { eq: "${BUG_LABEL_ID}" } }
          }
          first: 250
          orderBy: createdAt
        ) {
          nodes { ${ISSUE_FIELDS} }
        }
      }
    `;

    const data = await linearQuery(query);

    if (data.errors) {
      console.error("Linear GraphQL errors:", data.errors);
      return Response.json({ error: "Linear API returned errors", details: data.errors }, { status: 500 });
    }

    const normalize = (issue, isSentry = false) => {
      const creatorName = issue.creator?.name || "Unknown";
      // Handle email addresses: "chloe@farmshare.co" → "Chloe"
      // Handle names: "Chloe Smith" → "Chloe"
      let firstName = creatorName.includes("@")
        ? creatorName.split("@")[0].replace(/[._-]/g, " ").split(" ")[0]
        : creatorName.split(" ")[0];
      // Capitalize first letter
      firstName = firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase();

      let assigneeName = issue.assignee?.name || null;
      if (assigneeName) {
        assigneeName = assigneeName.includes("@")
          ? assigneeName.split("@")[0].replace(/[._-]/g, " ").split(" ")[0]
          : assigneeName.split(" ")[0];
        assigneeName = assigneeName.charAt(0).toUpperCase() + assigneeName.slice(1).toLowerCase();
      }

      return {
        id: issue.identifier,
        title: issue.title,
        priority: issue.priorityLabel === "No priority" ? null : issue.priorityLabel,
        status: issue.state.name,
        statusType: issue.state.type,
        createdBy: isSentry ? "Customer" : firstName,
        assignee: assigneeName,
        createdAt: issue.createdAt.split("T")[0],
        completedAt: issue.completedAt ? issue.completedAt.split("T")[0] : null,
      };
    };

    const bugs = [
      ...(data.data.supportBugs?.nodes || []).map((i) => normalize(i)),
      ...(data.data.productBugs?.nodes || []).map((i) => normalize(i)),
      ...(data.data.sentryBugs?.nodes || []).map((i) => normalize(i, true)),
    ];

    // Deduplicate by ID (in case a bug has both Bug label and is in multiple queries)
    const seen = new Set();
    const uniqueBugs = bugs.filter((b) => {
      if (seen.has(b.id)) return false;
      seen.add(b.id);
      return true;
    });

    // Sort by createdAt descending
    uniqueBugs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return Response.json(
      { bugs: uniqueBugs, fetchedAt: new Date().toISOString() },
      {
        headers: {
          "Cache-Control": "s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (err) {
    console.error("Bug API error:", err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
