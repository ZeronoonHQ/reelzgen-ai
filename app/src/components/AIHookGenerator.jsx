import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
    Sparkles,
    ChevronLeft,
    ChevronRight,
    Type,
    ArrowRight,
    X,
    RefreshCw
} from 'lucide-react';
import { toast } from "sonner";
import { AI_PROXY_URL } from '@/config';

// OpenAI is called through the backend's /ai proxy, which adds the API key server-side
const OPENAI_CHAT_URL = `${AI_PROXY_URL}/openai/v1/chat/completions`;

const AIHookGenerator = ({ value, onChange, logger }) => {
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [productDescription, setProductDescription] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatedHooks, setGeneratedHooks] = useState([]);
    const [currentHookIndex, setCurrentHookIndex] = useState(0);
    const [error, setError] = useState(null);
    const [targetAudience, setTargetAudience] = useState('');
    const [hookStyle, setHookStyle] = useState('');

    // Function to generate hooks using OpenAI API
    const generateHooks = async (description) => {
        logger.info('Generating hooks for product description', {
            descriptionLength: description.length,
            audience: targetAudience,
            style: hookStyle
        });

        try {
            setIsGenerating(true);
            setError(null);

            const promptEnhancements = [
                targetAudience ? `Target audience: ${targetAudience}` : '',
                hookStyle ? `Style preference: ${hookStyle}` : ''
            ].filter(item => item).join('\n');

            // Construct the system prompt with examples
            const systemPrompt = `You are a viral TikTok hook writer expert. Create 10 engaging, attention-grabbing TikTok hooks for the product described.
            
Each hook should:
- Be concise and immediate (ideally under 100 characters)
- Use popular TikTok formats like "POV:", "When you realize...", "The secret..."
- Include emojis where appropriate
- Create urgency or curiosity
- Feel authentic and not overly salesy
- Be in a list format, one hook per line, numbered 1-10
- DO NOT include quotation marks around the hooks

Examples of great TikTok hooks:
POV: You just found the product that changes everything 🤯
This is what they don't want you to know about...
I was skeptical until I tried THIS product...
The secret hack savvy shoppers are using...
You've been using it wrong your entire life...
What they don't tell you about this product on the packaging...
When you realize this product saves you 3 hours every day...
This product literally changed my life in 24 hours...
Dermatologists HATE that I'm sharing this product...
Nobody is talking about THIS feature of the product...`;

            // Make the actual API call to OpenAI
            logger.debug('Making OpenAI API call', { api: 'chat/completions' });
            const response = await fetch(OPENAI_CHAT_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    model: "gpt-4-turbo",
                    messages: [
                        {
                            role: "system",
                            content: systemPrompt
                        },
                        {
                            role: "user",
                            content: `Generate 10 unique, viral TikTok hooks for this product/service: 
                            
${description}

${promptEnhancements}`
                        }
                    ],
                    max_tokens: 500,
                    temperature: 0.7
                })
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => null);
                logger.error('OpenAI API error', {
                    status: response.status,
                    statusText: response.statusText,
                    errorData
                });
                throw new Error(errorData?.error?.message || 'Failed to generate hooks');
            }

            const data = await response.json();
            const generatedText = data.choices[0].message.content;

            // Parse the numbered list into an array of hooks
            // This regex looks for numbered items (1. 2. etc.) and captures the text after them
            const hooksArray = generatedText
                .split(/\d+\./)  // Split by numbered items
                .slice(1)        // Remove first empty element
                .map(hook => {
                    // Clean the hook: trim whitespace and remove quotes
                    hook = hook.trim();
                    // Remove double quotes at the beginning and end
                    hook = hook.replace(/^"(.*)"$/, '$1');
                    // Also remove single quotes at the beginning and end
                    hook = hook.replace(/^'(.*)'$/, '$1');
                    return hook;
                })
                .filter(hook => hook.length > 0);

            logger.info('Hooks generated successfully', {
                count: hooksArray.length,
                firstHook: hooksArray[0]
            });

            if (hooksArray.length === 0) {
                throw new Error('No valid hooks were generated. Please try again.');
            }

            setGeneratedHooks(hooksArray);
            setCurrentHookIndex(0);

            // Automatically set the first hook
            onChange(hooksArray[0]);

            // Close the dialog after successful generation
            setIsDialogOpen(false);

            toast.success(`Generated ${hooksArray.length} hooks successfully!`);

        } catch (error) {
            logger.error('Error generating hooks', error);
            setError(error.message || 'Failed to generate hooks. Please try again.');
            toast.error('Failed to generate hooks. Please try again.');
        } finally {
            setIsGenerating(false);
        }
    };

    // Load more hooks when user is about to reach the end
    const loadMoreHooks = async () => {
        if (currentHookIndex >= generatedHooks.length - 3 && productDescription) {
            logger.info('Loading more hooks', { currentCount: generatedHooks.length });
            try {
                setIsGenerating(true);

                // Make another call to OpenAI asking for more variations
                const response = await fetch(OPENAI_CHAT_URL, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        model: "gpt-4-turbo",
                        messages: [
                            {
                                role: "system",
                                content: "You are a viral TikTok hook writer expert. Create 5 more unique, engaging hooks that are different from what was already provided."
                            },
                            {
                                role: "user",
                                content: `I need 5 more unique TikTok hooks for this product/service: 
                                
${productDescription}

These hooks have already been used, so please create new ones that are different:
${generatedHooks.join('\n')}`
                            }
                        ],
                        max_tokens: 300,
                        temperature: 0.8
                    })
                });

                if (!response.ok) {
                    throw new Error('Failed to load more hooks');
                }

                const data = await response.json();
                const generatedText = data.choices[0].message.content;

                // Parse the new hooks
                const newHooksArray = generatedText
                    .split(/\d+\./)
                    .slice(1)
                    .map(hook => {
                        // Clean the hook: trim whitespace and remove quotes
                        hook = hook.trim();
                        // Remove double quotes at the beginning and end
                        hook = hook.replace(/^"(.*)"$/, '$1');
                        // Also remove single quotes at the beginning and end
                        hook = hook.replace(/^'(.*)'$/, '$1');
                        return hook;
                    })
                    .filter(hook => hook.length > 0);

                if (newHooksArray.length > 0) {
                    setGeneratedHooks(prev => [...prev, ...newHooksArray]);
                    logger.info('Additional hooks added', {
                        count: newHooksArray.length,
                        newTotal: generatedHooks.length + newHooksArray.length
                    });
                    toast.success(`Added ${newHooksArray.length} more hooks!`);
                }

            } catch (error) {
                logger.error('Error loading more hooks', error);
                toast.error('Failed to load more hooks');
            } finally {
                setIsGenerating(false);
            }
        }
    };

    // Navigate through hooks
    const navigateHooks = (direction) => {
        if (generatedHooks.length === 0) return;

        const newIndex = direction === 'next'
            ? Math.min(currentHookIndex + 1, generatedHooks.length - 1)
            : Math.max(currentHookIndex - 1, 0);

        logger.debug('Navigating hooks', { direction, from: currentHookIndex, to: newIndex });
        setCurrentHookIndex(newIndex);
        onChange(generatedHooks[newIndex]);

        // Check if we need to load more hooks
        if (direction === 'next' && currentHookIndex >= generatedHooks.length - 4) {
            loadMoreHooks();
        }
    };

    // Regenerate a single hook
    const regenerateSingleHook = async () => {
        if (!productDescription) {
            toast.error('Please provide a product description first');
            setIsDialogOpen(true);
            return;
        }

        try {
            logger.info('Regenerating single hook');
            setIsGenerating(true);

            const response = await fetch(OPENAI_CHAT_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    model: "gpt-4-turbo",
                    messages: [
                        {
                            role: "system",
                            content: "You are a viral TikTok hook writer expert. Create 1 unique, engaging hook."
                        },
                        {
                            role: "user",
                            content: `Generate 1 new viral TikTok hook for this product/service that's different from my existing hooks: 
                            
${productDescription}

Existing hooks (please create something different):
${generatedHooks.join('\n')}`
                        }
                    ],
                    max_tokens: 100,
                    temperature: 0.8
                })
            });

            if (!response.ok) {
                throw new Error('Failed to regenerate hook');
            }

            const data = await response.json();
            let newHook = data.choices[0].message.content.trim();

            // Remove any numbering or formatting that might be in the response
            newHook = newHook.replace(/^\d+\.?\s*/, '').trim();
            // Remove double quotes at the beginning and end
            newHook = newHook.replace(/^"(.*)"$/, '$1');
            // Also remove single quotes at the beginning and end
            newHook = newHook.replace(/^'(.*)'$/, '$1');

            // Update the current hook in the array
            const updatedHooks = [...generatedHooks];
            updatedHooks[currentHookIndex] = newHook;

            setGeneratedHooks(updatedHooks);
            onChange(newHook);

            toast.success('Hook regenerated!');

        } catch (error) {
            logger.error('Error regenerating hook', error);
            toast.error('Failed to regenerate hook');
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <div className="w-full">
            <div className="relative flex items-center">
                {/* Left Arrow Button */}
                {generatedHooks.length > 0 && (
                    <button
                        className={`absolute left-0 top-1/2 -translate-y-1/2 z-10 p-1 bg-white rounded-full shadow-sm border ${
                            currentHookIndex === 0 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-600 hover:bg-gray-50'
                        }`}
                        disabled={currentHookIndex === 0 || isGenerating}
                        onClick={() => navigateHooks('prev')}
                    >
                        <ChevronLeft size={18} />
                    </button>
                )}

                {/* Hook Input */}
                <Input
                    placeholder="Enter your hook text..."
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className={generatedHooks.length > 0 ? "px-9 text-center" : "pr-24"}
                />

                {/* Right Arrow Button */}
                {generatedHooks.length > 0 && (
                    <button
                        className={`absolute right-24 top-1/2 -translate-y-1/2 z-10 p-1 bg-white rounded-full shadow-sm border ${
                            currentHookIndex === generatedHooks.length - 1 || isGenerating ? 'text-gray-300 cursor-not-allowed' : 'text-gray-600 hover:bg-gray-50'
                        }`}
                        disabled={currentHookIndex === generatedHooks.length - 1 || isGenerating}
                        onClick={() => navigateHooks('next')}
                    >
                        <ChevronRight size={18} />
                    </button>
                )}

                {/* Clear & AI Buttons */}
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center space-x-1">
                    {generatedHooks.length > 0 && (
                        <button
                            className="p-1 hover:bg-gray-100 rounded"
                            onClick={regenerateSingleHook}
                            disabled={isGenerating}
                            title="Regenerate this hook"
                        >
                            <RefreshCw size={16} className={isGenerating ? "text-gray-300 animate-spin" : "text-gray-400"} />
                        </button>
                    )}
                    <button
                        className="p-1 hover:bg-gray-100 rounded"
                        onClick={() => onChange('')}
                        title="Clear hook"
                    >
                        <X size={16} className="text-gray-400" />
                    </button>
                    <Button
                        size="sm"
                        variant="outline"
                        className="ml-2 flex items-center gap-1 bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100"
                        onClick={() => setIsDialogOpen(true)}
                        disabled={isGenerating}
                    >
                        <Sparkles size={14} />
                        {isGenerating ? 'Generating...' : 'AI'}
                    </Button>
                </div>
            </div>

            {generatedHooks.length > 0 && (
                <div className="mt-2 text-xs text-gray-500 flex justify-center">
                    <span>{currentHookIndex + 1} of {generatedHooks.length}</span>
                    {isGenerating && (
                        <span className="ml-2 animate-pulse">Loading more hooks...</span>
                    )}
                </div>
            )}

            {/* AI Hook Generator Dialog */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Sparkles size={18} className="text-purple-600" />
                            Generate Viral TikTok Hooks
                        </DialogTitle>
                        <DialogDescription>
                            Describe your product or service to generate engaging hooks.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 py-4">
                        {/* Product Description Input */}
                        <div>
                            <label htmlFor="product-description" className="block text-sm font-medium mb-2">
                                Product Description <span className="text-red-500">*</span>
                            </label>
                            <Textarea
                                id="product-description"
                                placeholder="Describe your product, its benefits, features, and unique selling points..."
                                value={productDescription}
                                onChange={(e) => setProductDescription(e.target.value)}
                                rows={4}
                                className="resize-none"
                            />
                        </div>

                        {/* Target Audience (Optional) */}
                        <div>
                            <label htmlFor="target-audience" className="block text-sm font-medium mb-2">
                                Target Audience <span className="text-gray-400">(Optional)</span>
                            </label>
                            <Input
                                id="target-audience"
                                placeholder="e.g., Millennials interested in fitness, working professionals, etc."
                                value={targetAudience}
                                onChange={(e) => setTargetAudience(e.target.value)}
                            />
                        </div>

                        {/* Hook Style Preference (Optional) */}
                        <div>
                            <label htmlFor="hook-style" className="block text-sm font-medium mb-2">
                                Style Preference <span className="text-gray-400">(Optional)</span>
                            </label>
                            <Input
                                id="hook-style"
                                placeholder="e.g., Funny, dramatic, educational, shocking, etc."
                                value={hookStyle}
                                onChange={(e) => setHookStyle(e.target.value)}
                            />
                        </div>

                        {/* Error Message */}
                        {error && (
                            <div className="p-3 bg-red-50 border border-red-100 rounded-md text-red-600 text-sm">
                                {error}
                            </div>
                        )}

                        {/* Generate Button */}
                        <Button
                            className="w-full"
                            onClick={() => generateHooks(productDescription)}
                            disabled={!productDescription.trim() || isGenerating}
                        >
                            {isGenerating ? (
                                <>Generating <span className="ml-1 animate-pulse">...</span></>
                            ) : (
                                <>Generate AI Hooks <ArrowRight size={16} className="ml-2" /></>
                            )}
                        </Button>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default AIHookGenerator;