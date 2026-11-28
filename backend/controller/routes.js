import path from "path"
const _dirname = import.meta.dirname;

import OpenAI from "openai"
const openai = new OpenAI({apiKey: process.env.OPENAI_API_KEY})




export const getRoot = (req, res) => {
    res.send("ReelzGen API")
}

export const getTest = (req, res) => {
    res.render(path.join(_dirname, "views", "test.ejs"))
}

export const postTest = async (req, res) => {

    const completion = await openai.chat.completions.create({
        model: "gpt-4-turbo",
        store: true,
        max_tokens: 300,
        messages: [
            {"role": "user", "content": req.body.prompt }
        ]
    });

    res.end(JSON.stringify(completion));
}







