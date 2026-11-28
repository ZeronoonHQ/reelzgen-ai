// utils/scriptOptimizer.js
import axios from 'axios';
import * as dotenv from 'dotenv';

dotenv.config();

/**
 * Optimizes a script to fit within a character limit while maintaining key product information
 *
 * @param {string} originalScript - The original script text provided by the user
 * @param {string} productDescription - The product description to help focus the optimization
 * @param {number} maxCharCount - Maximum character count for the optimized script
 * @returns {Promise<string>} - The optimized script that fits within the character limit
 */
export async function optimizeScript(originalScript, productDescription, maxCharCount) {
    try {
        // Call OpenAI to optimize the script
        const response = await axios.post(
            'https://api.openai.com/v1/chat/completions',
            {
                model: 'gpt-4o',
                messages: [
                    {
                        role: 'system',
                        content: `You are an expert in crafting concise, impactful product presentation scripts.
                        Your task is to optimize a script to fit within ${maxCharCount} characters while maintaining these priorities:
                        1. Preserve key product features and benefits
                        2. Maintain a natural, conversational tone
                        3. Keep the most compelling selling points
                        4. Ensure it sounds like a person talking, not marketing copy
                        5. Aim for a script that can be spoken in about 10 seconds
                        
                        Only return the optimized script with no additional text, explanations, or formatting.`
                    },
                    {
                        role: 'user',
                        content: `I need to optimize this script to be under ${maxCharCount} characters for a 10-second video:
                        
                        ORIGINAL SCRIPT:
                        "${originalScript}"
                        
                        PRODUCT DESCRIPTION (for context):
                        "${productDescription}"
                        
                        Please optimize this script to be concise while maintaining the key information and selling points.`
                    }
                ],
                temperature: 0.7,
                max_tokens: 300
            },
            {
                headers: {
                    'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        // Extract and return the optimized script
        const optimizedScript = response.data.choices[0].message.content.trim();

        // If somehow the optimized script is still too long, do a simple truncation
        if (optimizedScript.length > maxCharCount) {
            return optimizedScript.substring(0, maxCharCount - 3) + '...';
        }

        return optimizedScript;
    } catch (error) {
        console.error('Error optimizing script:', error);

        // Fallback: If API call fails, do a simple truncation
        if (originalScript.length > maxCharCount) {
            return originalScript.substring(0, maxCharCount - 3) + '...';
        }

        return originalScript;
    }
}

/**
 * Analyzes a script to estimate the spoken duration
 *
 * @param {string} script - The script to analyze
 * @returns {number} - Estimated duration in seconds
 */
export function estimateScriptDuration(script) {
    // Average speaking rate is about 150 words per minute or 2.5 words per second
    // Simplifying by counting characters with an average of 5-6 characters per word
    const chars = script.length;
    const wordsEstimate = chars / 5.5;
    const durationEstimate = wordsEstimate / 2.5;

    // Add a buffer for pauses and variations in speech
    return Math.max(Math.ceil(durationEstimate * 1.1), 1);
}