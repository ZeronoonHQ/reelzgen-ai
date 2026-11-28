import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import html2canvas from 'html2canvas-pro';
import { Player } from '@remotion/player';
import supabase from '../../../utils/supabase';
import MemeVideoComposition from './MemeVideoComposition';
import Sidebar from '../../components/Sidebar';
import Header from '../../components/Header';
import { Box, CssVarsProvider } from "@mui/joy";
import { Home, ChevronRight, ArrowLeft, Wand2, RefreshCw, Edit } from 'lucide-react';
import { toast } from "sonner";
import { useLocation } from 'react-router-dom';
import { API_URL, AI_PROXY_URL } from '@/config';

const MemeMaker = () => {
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const initialQuery = queryParams.get('query') || '';

  const [memeTemplates, setMemeTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [texts, setTexts] = useState([]);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [aiGenerationLoading, setAiGenerationLoading] = useState(false);
  const [userPrompt, setUserPrompt] = useState(initialQuery);
  const [isEditingPrompt, setIsEditingPrompt] = useState(false);
  const memeRef = useRef(null);

  // Fetch Meme Templates from Supabase
  useEffect(() => {
    const fetchMemes = async () => {
      setLoading(true); 
      const { data, error } = await supabase.from('meme_templates').select('*');
      if (error) {
        console.error('Error fetching memes:', error);
        setError(error.message);
      } else {
        setMemeTemplates(data);
        // Auto-select first template if query exists
        if (initialQuery && data.length > 0) {
          handleTemplateSelect(data[0]);
        }
      }
      setLoading(false);
    };
    fetchMemes();
  }, []);

  // Preload Image when Template is Selected
  useEffect(() => {
    if (selectedTemplate) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = selectedTemplate.src;
      img.onload = () => {
        setImageLoaded(true);
        // Auto-generate texts if initial query exists
        if (initialQuery) {
          generateMemeTexts();
        }
      };
      img.onerror = () => {
        console.error('Failed to load image');
        setImageLoaded(false);
      };
    }
  }, [selectedTemplate]);

  const API_CONFIG = {
    openai: {
      baseUrl: `${AI_PROXY_URL}/openai/v1`, // backend /ai proxy adds the key server-side
      defaultHeaders: () => ({
        'Content-Type': 'application/json',
      }),
    }
  };

  // AI-Powered Meme Text Generation
  const generateMemeTexts = async (customPrompt) => {
    const prompt = customPrompt || userPrompt;
    
    if (!prompt) {
      toast.error('Please provide a prompt for AI text generation');
      return;
    }

    setAiGenerationLoading(true);
    try {
      const response = await fetch(`${API_CONFIG.openai.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: API_CONFIG.openai.defaultHeaders(),
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content: `You are a meme text generator for a specific meme template. 
              Meme Description: ${selectedTemplate.meme_description || 'Generic meme template'}
              
              Template Specifics:
              - Number of text fields: ${selectedTemplate.text_positions.length}
              
              Guidelines:
              - Create witty, humorous, and engaging text that matches the meme's typical style
              - Ensure the text is concise and punchy
              - Adapt the humor to the specific meme template's usual format
              - Make the text relatable and suitable for social media sharing 
              - Generate the text alone suitable for a user to see in ui, anything else like a guideline like (**Top Text **:) should be filtered
              - Each text should be 100% relatable to the meme template
              - Each text should have 1-3 WifiPasswordSharp, no more because it's for an immage nad can't be cloggy
              - There should absolutely be just the meme words, and nothing like a description like "Boyfriend:" `
            },
            {
              role: "user", 
              content: `Generate meme text for this topic: "${prompt}". 
              The meme template suggests ${selectedTemplate.text_positions.length} text areas.
              Make the text funny, clever, and aligned with the meme's typical humor style.`
            }
          ],
          max_tokens: 100,
          temperature: 0.8
        })
      });

      if (!response.ok) {
        throw new Error('Failed to generate meme text');
      }

      const data = await response.json();
      const generatedText = data.choices[0].message.content.split('\n')
        .filter(text => text.trim() !== '')
        .slice(0, selectedTemplate.text_positions.length);

      setTexts(generatedText);
      toast.success('Meme text generated successfully!');
      setIsEditingPrompt(false);
    } catch (error) {
      console.error('Error generating meme text:', error);
      toast.error('Failed to generate meme text');
    } finally {
      setAiGenerationLoading(false);
    }
  };

  // Select a Meme Template
  const handleTemplateSelect = (template) => {
    setSelectedTemplate(template);
    setTexts(new Array(template.text_positions.length).fill(''));
    setImageLoaded(false);
    
    // If there's an initial query, generate texts
    if (initialQuery) {
      generateMemeTexts();
    }
  };

  // Handle Text Input Changes
  const handleTextChange = (index, value) => {
    const newTexts = [...texts];
    newTexts[index] = value;
    setTexts(newTexts);
  };

  // Export Meme as PNG
  const exportMeme = async () => {
    if (!memeRef.current || !imageLoaded) {
      toast.error('Meme not ready for export');
      return;
    }
    try {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const canvas = await html2canvas(memeRef.current, { 
        useCORS: true,
        backgroundColor: null,
        scale: 2,
      });
      if (!canvas) {
        toast.error('Failed to generate meme image');
        return;
      }
      const link = document.createElement('a');
      link.download = `meme-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      if (link.href === 'data:,') {
        throw new Error('Empty canvas data URL');
      }
      link.click();
      toast.success('Meme exported successfully!');
    } catch (error) {
      console.error('PNG Export Error:', error);
      toast.error(`Export failed: ${error.message}`);
    }
  };

  // Generate Meme Video
  const generateMemeVideo = async () => {
    try {
      const response = await fetch(`${API_URL}/meme-render-video`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          template: selectedTemplate,
          texts,
          prompt: userPrompt
        }),
      });
      const data = await response.json();
      if (data.success) {
        window.open(data.url, '_blank');
        toast.success('Meme video generated successfully!');
      } else {
        throw new Error(data.error || 'Failed to generate video');
      }
    } catch (error) {
      console.error('Video generation error:', error);
      toast.error('Failed to generate video');
    }
  };

  // Preview component for video rendering
  const MemePreview = () => {
    const slides = [{
      imageUrl: selectedTemplate?.src,
      texts: texts,
      textPositions: selectedTemplate?.text_positions
    }];
    return (
      <div className="w-full h-full flex justify-center items-center">
        <Player
          component={MemeVideoComposition}
          compositionWidth={540}
          compositionHeight={960}
          durationInFrames={150}
          fps={30}
          inputProps={{ slides }}
          style={{ width: '100%', maxHeight: '100%', objectFit: 'contain' }}
        />
      </div>
    );
  };

  return (
    <CssVarsProvider disableTransitionOnChange>
      <div className="flex w-screen h-screen overflow-hidden bg-gray-50">
        <Header />
        <Box sx={{ display: { xs: 'none', sm: 'block' }, width: 'auto' }}>
          <Sidebar />
        </Box>
        <main className="flex-1 flex flex-col w-full h-full overflow-hidden">
          <div className="flex flex-col gap-6 px-4 pt-16 pb-6 md:px-8 md:pt-12 md:pb-6 h-full">
            {/* Breadcrumb navigation */}
            <div className="flex items-center">
              <nav className="pl-0" aria-label="breadcrumbs">
                <ol className="flex items-center text-sm">
                  <li>
                    <a href="/dashboard" aria-label="Home" className="text-gray-500 hover:text-gray-700">
                      <Home size={16} />
                    </a>
                  </li>
                  <li className="mx-1"><ChevronRight size={14} className="text-gray-400" /></li>
                  <li>
                    <a href="/dashboard" className="text-gray-500 hover:text-gray-700 text-xs font-medium">
                      AI Studio
                    </a>
                  </li>
                  <li className="mx-1"><ChevronRight size={14} className="text-gray-400" /></li>
                  <li><span className="text-gray-800 text-xs font-medium">Meme Maker</span></li>
                </ol>
              </nav>
            </div>
            <div>
              <a href="/dashboard" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800">
                <ArrowLeft size={16} className="mr-1" />
                Back to dashboard
              </a>
            </div>

            {/* Main Content Layout */}
            <div className="flex flex-1 overflow-hidden">
              {/* Templates Section - Left Sidebar */}
              <div className="w-64 bg-gray-100 overflow-y-auto p-4 border-r">
                <h2 className="text-lg font-semibold mb-4">Meme Templates</h2>
                {loading && <p>Loading meme templates...</p>}
                {error && <p className="text-red-500">Error: {error}</p>}
                <div className="grid grid-cols-2 gap-2">
                  {memeTemplates.map((template) => (
                    <img
                      key={template.id}
                      src={template.src}
                      alt={template.id}
                      className={`w-full aspect-square cursor-pointer object-cover rounded ${selectedTemplate?.id === template.id ? 'border-4 border-blue-500' : ''}`}
                      onClick={() => handleTemplateSelect(template)}
                    />
                  ))}
                </div>
              </div>

              {/* Main Content - Right Side */}
              <div className="flex-1 flex flex-col">
                {/* Preview Section */}
                <div className="flex-1 flex items-center justify-center bg-gray-200 p-4">
                  {selectedTemplate ? (
                    <div ref={memeRef} className="w-full max-w-md h-full">
                      <MemePreview />
                    </div>
                  ) : (
                    <p className="text-gray-500">Select a template to start</p>
                  )}
                </div>

                {/* AI Text Generation Section */}
                
              </div>
              {selectedTemplate && (
                  <div className="bg-white p-4 border-t space-y-4">
                    {/* Prompt Input with Edit/Regenerate Options */}
                    <div className="flex space-x-2">
                      {isEditingPrompt ? (
                        <Textarea 
                          placeholder="Enter a new prompt for AI to generate meme text"
                          value={userPrompt}
                          onChange={(e) => setUserPrompt(e.target.value)}
                          className="flex-1"
                        />
                      ) : (
                        <div className="flex-1 flex items-center space-x-2 bg-gray-100 p-2 rounded">
                          <p className="flex-1 text-gray-700 truncate">{userPrompt}</p>
                          <button 
                            onClick={() => setIsEditingPrompt(true)}
                            className="text-gray-500 hover:text-blue-600"
                            title="Edit Prompt"
                          >
                            <Edit size={16} />
                          </button>
                        </div>
                      )}
                      
                      <Button 
                        onClick={() => generateMemeTexts()}
                        disabled={aiGenerationLoading}
                        className="flex items-center"
                        variant="outline"
                      >
                        <RefreshCw className="mr-2" size={16} />
                        {aiGenerationLoading ? 'Regenerating...' : 'Regenerate'}
                      </Button>

                      {isEditingPrompt && (
                        <Button 
                          onClick={() => {
                            generateMemeTexts();
                            setIsEditingPrompt(false);
                          }}
                          disabled={aiGenerationLoading}
                          className="flex items-center"
                        >
                          <Wand2 className="mr-2" size={16} />
                          {aiGenerationLoading ? 'Generating...' : 'Generate'}
                        </Button>
                      )}
                    </div>

                    {/* Manual Text Input Section */}
                    <div className="space-y-2">
                      {selectedTemplate.text_positions.map((_, index) => (
                        <Input 
                          key={index} 
                          placeholder={`Text ${index + 1}`} 
                          value={texts[index]} 
                          onChange={(e) => handleTextChange(index, e.target.value)} 
                          className="w-full" 
                        />
                      ))}
                      <div className="flex space-x-4 mt-4">
                        <Button 
                          onClick={exportMeme} 
                          disabled={!imageLoaded}
                          className="flex-1"
                          variant="outline"
                        >
                          Export PNG
                        </Button>
                        <Button 
                          onClick={generateMemeVideo} 
                          disabled={!imageLoaded}
                          className="flex-1"
                        >
                          Generate Video
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
            </div>
          </div>
        </main>
      </div>
    </CssVarsProvider>
  );
};

export default MemeMaker;