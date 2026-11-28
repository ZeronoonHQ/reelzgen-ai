// promptGeneratorRoutes.js
import express from 'express';
import { supabase } from '../config/supabase.js';
import axios from 'axios';
import * as dotenv from 'dotenv';
import RunwayML from '@runwayml/sdk';

const client = new RunwayML();

dotenv.config();

const router = express.Router();

/**
 * Generate an optimized ChatGPT prompt for product actor editing
 */
export const generateProductPrompt = async (req, res) => {
    try {
        const {
            userId,
            modelId,
            templateId,
            productDescription,
            actorActionSuggestion,
            videoDuration = 10 // Default video duration
        } = req.body;

        // Validate required fields
        if ((!modelId && !templateId) || !productDescription) {
            return res.status(400).json({
                error: 'Missing required parameters. Need model info and product description.'
            });
        }

        // Get info about the model/template being used
        let modelContext = {};

        if (templateId) {
            // Get template details
            const { data: template, error: templateError } = await supabase
                .from('model_templates')
                .select('*')
                .eq('id', templateId)
                .single();

            if (templateError || !template) {
                return res.status(404).json({ error: 'Template model not found' });
            }

            modelContext = {
                name: template.name || 'AI Character',
                type: 'Template',
                gender: template.gender || 'unspecified',
                style: template.category || 'standard',
                pose: template.pose_description || 'natural pose'
            };
        } else {
            // Get user model details
            const { data: model, error: modelError } = await supabase
                .from('ai_models')
                .select('*')
                .eq('id', modelId)
                .eq('user_id', userId)
                .single();

            if (modelError || !model) {
                return res.status(404).json({ error: 'AI model not found or unauthorized' });
            }

            modelContext = {
                name: model.name || 'AI Character',
                type: 'Custom User Model',
                gender: model.gender || 'unspecified',
                style: model.style || 'standard',
                pose: model.pose_description || 'natural pose'
            };
        }

        try {
            // First, analyze the product description to extract key characteristics
            console.log('Analyzing product description...');

            const productAnalysisResponse = await axios.post(
                'https://api.openai.com/v1/chat/completions',
                {
                    model: 'gpt-4o',
                    messages: [
                        {
                            role: 'system',
                            content: `You are a product analysis expert. From a product description, identify:
                1. Product category (electronics, cosmetics, beverage, etc.)
                2. Key physical characteristics (size, shape, color)
                3. Notable visual features
                4. How people typically hold or interact with this type of product
                Format as JSON with these four keys. Keep it concise.`
                        },
                        {
                            role: 'user',
                            content: `Analyze this product: ${productDescription}`
                        }
                    ],
                    temperature: 0.3,
                    max_tokens: 200,
                    response_format: { type: "json_object" }
                },
                {
                    headers: {
                        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            // Parse the product analysis
            const productAnalysis = JSON.parse(productAnalysisResponse.data.choices[0].message.content);

            // Generate an optimized prompt using the enriched context
            console.log('Generating optimized prompt...');

            const response = await axios.post(
                'https://api.openai.com/v1/chat/completions',
                {
                    model: 'gpt-4o',
                    messages: [
                        {
                            role: 'system',
                            content: `You are an expert in creating personalized, detailed product placement instructions for image editing.
                Generate a clear, specific prompt to instruct ChatGPT to edit an image 
                where a person will be holding a product. 
                
                Your prompt should:
                1. Be conversational and specific to the exact product being shown
                2. Request careful placement of the product in the person's hand in a way that looks natural for this specific type of product
                3. Incorporate details about how this particular product would realistically be held or displayed
                4. Suggest specific lighting adjustments to make the product stand out while looking natural
                5. Suggest specific positioning based on the model's style and the product type
                6. Include specific details about sizing proportions appropriate for this exact product
                7. Request that the model's expression and pose complement the product
                8. Mention that the final video will be ${videoDuration} seconds long
                ${actorActionSuggestion ? `9. Incorporate these specific action suggestions: ${actorActionSuggestion}` : ''}
                
                Your output should ONLY be the optimized prompt - nothing else. Make it sound natural and conversational, as if a professional photographer was instructing an image editor.`
                        },
                        {
                            role: 'user',
                            content: `Create a personalized product placement prompt for:
                
                PRODUCT INFORMATION:
                Description: ${productDescription}
                Category: ${productAnalysis.category}
                Physical traits: ${productAnalysis.characteristics}
                Visual features: ${productAnalysis.visualFeatures}
                Typical handling: ${productAnalysis.typicalInteraction}
                
                MODEL INFORMATION:
                Name: ${modelContext.name}
                Type: ${modelContext.type}
                Style: ${modelContext.style}
                Pose: ${modelContext.pose}
                
                Video duration: ${videoDuration} seconds
                
                The prompt should feel tailored exactly to this specific product and model combination.`
                        }
                    ],
                    temperature: 0.7,
                    max_tokens: 400
                },
                {
                    headers: {
                        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            // Get the optimized prompt
            const generatedPrompt = response.data.choices[0].message.content.trim();
            console.log("Generated prompt:", generatedPrompt);

            // Store the generated prompt for analytics
            try {
                await supabase
                    .from('prompt_analytics')
                    .insert([
                        {
                            user_id: userId,
                            product_description: productDescription,
                            model_id: templateId ? null : modelId,
                            template_id: templateId || null,
                            generated_prompt: generatedPrompt,
                            action_suggestions: actorActionSuggestion || null,
                            video_duration: videoDuration,
                            created_at: new Date()
                        }
                    ]);
            } catch (analyticsError) {
                console.error('Analytics error:', analyticsError);
                // Non-blocking error - continue execution
            }

            // Return the generated prompt
            return res.status(200).json({
                prompt: generatedPrompt
            });

        } catch (apiError) {
            console.error('API error:', apiError);

            // Create a fallback prompt if the API call fails
            let fallbackPrompt;

            if (actorActionSuggestion) {
                fallbackPrompt = `Modify this image to show the model holding and showcasing this product: ${productDescription}. 
          Make the product the focal point while ensuring it fits proportionately in the model's hand. 
          The model should ${actorActionSuggestion} while maintaining a natural pose and expression.
          Ensure the lighting highlights the product naturally. The final video will be ${videoDuration} seconds long.`;
            } else {
                fallbackPrompt = `Modify this image to show the model holding and showcasing this product: ${productDescription}. 
          Make the product the focal point while ensuring it fits proportionately in the model's hand.
          Ensure natural positioning, appealing lighting, and maintain the model's original expression.
          The final video will be ${videoDuration} seconds long.`;
            }

            return res.status(200).json({
                prompt: fallbackPrompt,
                fallback: true
            });
        }
    } catch (error) {
        console.error('Error generating product prompt:', error);

        // Create a fallback prompt if the API call fails
        let fallbackPrompt;

        if (actorActionSuggestion) {
            fallbackPrompt = `Modify this image to show the model holding and showcasing this product: ${productDescription}. 
        Make the product the focal point while ensuring it fits proportionately in the model's hand. 
        The model should ${actorActionSuggestion} while maintaining a natural pose and expression.
        Ensure the lighting highlights the product naturally. The final video will be 10 seconds long.`;
        } else {
            fallbackPrompt = `Modify this image to show the model holding and showcasing this product: ${productDescription}. 
        Make the product the focal point while ensuring it fits proportionately in the model's hand.
        Ensure natural positioning, appealing lighting, and maintain the model's original expression.
        The final video will be 10 seconds long.`;
        }

        return res.status(200).json({
            prompt: fallbackPrompt,
            fallback: true
        });
    }
};

// Express route handler
router.post('/generate-prompt', generateProductPrompt);

export default router;

