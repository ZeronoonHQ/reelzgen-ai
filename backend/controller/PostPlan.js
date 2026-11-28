import { z } from "zod";
import { zodResponseFormat } from "openai/helpers/zod";
import OpenAI from "openai"
const openai = new OpenAI({apiKey: process.env.OPENAI_API_KEY})

const PlanResponse = z.object({
    title: z.string(),
    description: z.string(),
    duration: z.string(),
    daily_tasks: z.array(z.string()),
    milestones: z.array(z.string()),
    outcome: z.string(),
});

const postPlan = async (req, res) => {

    console.log(req.body.plan_assist)

    const completion = await openai.beta.chat.completions.parse({
        model: "gpt-4o-2024-08-06",
        store: true,
        max_tokens: 300,
        messages: [
            { role: "system", content: "You are an AI assistant that outputs structured plans for user goals." },
            { role: "user", content: JSON.stringify(req.body.plan_assist) },
        ],
        response_format: zodResponseFormat(PlanResponse, "plan_response"),
    });

    const plan_response = completion.choices[0].message

    // If the model refuses to respond, you will get a refusal message
    if (plan_response.refusal) {
        console.log(plan_response.refusal);
    } else {
        console.log(plan_response.parsed);
    }

    res.end(JSON.stringify(completion));


}

export default postPlan;