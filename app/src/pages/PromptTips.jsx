import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Info, Lightbulb } from 'lucide-react';

export const PromptTips = () => {
  return (
    <Card>
      <CardContent className="p-6">
        <h3 className="text-lg font-medium mb-4 flex items-center">
          <Lightbulb className="mr-2 text-amber-500" size={18} />
          Prompt Tips
        </h3>
        
        <Accordion type="single" collapsible className="w-full">
          <AccordionItem value="item-1">
            <AccordionTrigger>For UGC Selfie Style</AccordionTrigger>
            <AccordionContent>
              <p className="text-sm text-gray-600 mb-2">
                For selfie-style images that work well with Runway's image to video:
              </p>
              <ul className="list-disc pl-5 text-sm text-gray-600 space-y-1">
                <li>Use "portrait of a person" as your base</li>
                <li>Specify "realistic, high resolution, 8k"</li>
                <li>Add "looking at camera, head and shoulders shot"</li>
                <li>Choose modern backgrounds like "coffee shop, office, urban street"</li>
              </ul>
            </AccordionContent>
          </AccordionItem>
          
          <AccordionItem value="item-2">
            <AccordionTrigger>Improve Quality</AccordionTrigger>
            <AccordionContent>
              <p className="text-sm text-gray-600 mb-2">
                Add these terms to enhance image quality:
              </p>
              <ul className="list-disc pl-5 text-sm text-gray-600 space-y-1">
                <li>"highly detailed, professional, award winning"</li>
                <li>"studio lighting, sharp focus, high definition"</li>
                <li>"4k, 8k, ultra HD, photorealistic"</li>
              </ul>
            </AccordionContent>
          </AccordionItem>
          
          <AccordionItem value="item-3">
            <AccordionTrigger>Effective Negative Prompts</AccordionTrigger>
            <AccordionContent>
              <p className="text-sm text-gray-600 mb-2">
                Use these in your negative prompt to avoid common issues:
              </p>
              <ul className="list-disc pl-5 text-sm text-gray-600 space-y-1">
                <li>"blurry, distorted, low quality, pixelated"</li>
                <li>"deformed features, extra fingers, bad anatomy"</li>
                <li>"oversaturated, unrealistic lighting, bad composition"</li>
              </ul>
            </AccordionContent>
          </AccordionItem>
          
          <AccordionItem value="item-4">
            <AccordionTrigger>Style Guide</AccordionTrigger>
            <AccordionContent>
              <p className="text-sm text-gray-600 mb-2">
                Popular styles that work well for video conversion:
              </p>
              <ul className="list-disc pl-5 text-sm text-gray-600 space-y-1">
                <li><strong>Professional:</strong> "business attire, clean background, professional lighting"</li>
                <li><strong>Casual:</strong> "natural daylight, outdoor setting, casual clothing"</li>
                <li><strong>Creative:</strong> "artistic, vibrant colors, unique composition"</li>
              </ul>
            </AccordionContent>
          </AccordionItem>
          
          <AccordionItem value="item-5">
            <AccordionTrigger>Prompt Structure</AccordionTrigger>
            <AccordionContent>
              <p className="text-sm text-gray-600 mb-1">
                For best results, structure your prompt this way:
              </p>
              <div className="bg-gray-100 p-3 rounded text-sm font-mono my-2">
                [Subject] + [Details] + [Style] + [Quality Boosters] + [Composition]
              </div>
              <p className="text-sm text-gray-600">
                Example: "Portrait of a young professional woman with short dark hair, wearing a blue business suit, in a modern office environment, photorealistic, high resolution, 8k, professional lighting, looking at camera"
              </p>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </CardContent>
    </Card>
  );
};