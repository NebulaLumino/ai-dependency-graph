import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { input } = body;

    const prompt = `You are a systems architect. Analyze the following service dependency graph and provide insights:

${input}

For each service, identify:
1. Service type (API gateway, microservice, database, cache, queue, external)
2. Criticality level (high/medium/low based on how many services depend on it)
3. Potential bottlenecks (services with many incoming/outgoing dependencies)
4. Single points of failure (services that if they go down, many others fail)
5. Coupling concerns (unhealthy dependencies, circular dependencies if any)

Provide a structured analysis report with sections:
1. Architecture Overview
2. Service Criticality Analysis
3. Bottleneck Identification
4. Risk Assessment
5. Recommendations for improving the architecture

Be specific and technical. Assume a cloud-native microservices architecture.`;

    const response = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.DEEPSEEK_API_KEY || "sk-48987c1a1dc246ecb1b52a01647e8b16"}`,
      },
      body: JSON.stringify({ model: "deepseek-chat", messages: [{ role: "user", content: prompt }], temperature: 0.7, max_tokens: 2000 }),
    });

    if (!response.ok) return NextResponse.json({ error: `API error: ${response.status}` }, { status: response.status });
    const data = await response.json();
    return NextResponse.json({ result: data.choices?.[0]?.message?.content || "No result generated." });
  } catch (error: unknown) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
}
