// src/pages/AutomationSetup.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Home,
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  Check,
  Calendar,
  Clock,
  MessageSquare,
  Video,
  FileText,
  Save,
  Users,
  Zap,
  RotateCcw,
  Lock
} from 'lucide-react';
import { FaInstagram, FaTiktok } from 'react-icons/fa';
import supabase from '../../utils/supabase.ts';

// Import local components
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';

export default function AutomationSetup() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditMode = !!id;

  // State for multistep form
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [accounts, setAccounts] = useState([]);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    brand_description: '',
    brand_goal: '',
    account_type: '',
    user_id: '',
    account_name: '',
    post_types: ['ugc', 'talking_actor', 'slideshow'], // Default to all three types
    frequency: 'weekly',
    post_days: {
      monday: false,
      tuesday: false,
      wednesday: false,
      thursday: false,
      friday: false,
      saturday: false,
      sunday: false,
    },
    post_time: '10:00', // Default post time (10 AM)
    post_styles: {
      ugc: 'humorous',
      talking_actor: 'educational',
      slideshow: 'inspirational'
    },
    requires_approval: true,
    status: 'draft',
    content_variation: true // Whether to rotate content types
  });

  // Fetch connected accounts from Supabase
  const fetchAccounts = async () => {
    try {
      const userId = localStorage.getItem('userId');

      const { data, error } = await supabase
          .from('user_social_accounts')
          .select('*')
          .eq('user_id', userId);

      if (error) throw error;

      setAccounts(data || []);
    } catch (err) {
      console.error('Error fetching accounts:', err);
      setError('Failed to load your connected accounts. Please try again.');
    }
  };

  // Fetch automation data if in edit mode
  const fetchAutomationData = async () => {
    if (!isEditMode) return;

    try {
      setLoading(true);

      const { data, error } = await supabase
          .from('automations')
          .select('*')
          .eq('id', id)
          .single();

      if (error) throw error;

      if (data) {
        // Transform the data to match our form structure
        setFormData({
          name: data.name || '',
          brand_description: data.account_description || '',
          brand_goal: data.account_goal || '',
          account_type: data.account_type || '',
          user_id: data.user_id || '',
          account_name: data.account_name || '',
          post_types: data.post_types || ['ugc', 'talking_actor', 'slideshow'],
          frequency: data.frequency || 'weekly',
          post_days: data.post_days || {
            monday: false,
            tuesday: false,
            wednesday: false,
            thursday: false,
            friday: false,
            saturday: false,
            sunday: false,
          },
          post_time: data.post_time || '10:00',
          post_styles: data.post_styles || {
            ugc: 'humorous',
            talking_actor: 'educational',
            slideshow: 'inspirational'
          },
          requires_approval: data.requires_approval !== undefined ? data.requires_approval : true,
          status: data.status || 'draft',
          content_variation: data.content_variation !== undefined ? data.content_variation : true
        });
      }
    } catch (err) {
      console.error('Error fetching automation data:', err);
      setError('Failed to load automation details. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
    fetchAutomationData();
  }, [id]);

  // Handle form input changes
  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (type === 'checkbox') {
      if (name.startsWith('post_days.')) {
        const day = name.split('.')[1];
        setFormData({
          ...formData,
          post_days: {
            ...formData.post_days,
            [day]: checked
          }
        });
      } else {
        setFormData({
          ...formData,
          [name]: checked
        });
      }
    } else {
      setFormData({
        ...formData,
        [name]: value
      });
    }
  };

  // Handle post type selection
  const handlePostTypeToggle = (type) => {
    const currentTypes = [...formData.post_types];

    if (currentTypes.includes(type)) {
      // Don't allow removing if it's the only type selected
      if (currentTypes.length > 1) {
        setFormData({
          ...formData,
          post_types: currentTypes.filter(t => t !== type)
        });
      }
    } else {
      setFormData({
        ...formData,
        post_types: [...currentTypes, type]
      });
    }
  };

  // Handle post style selection for a specific content type
  const handlePostStyleChange = (contentType, style) => {
    setFormData({
      ...formData,
      post_styles: {
        ...formData.post_styles,
        [contentType]: style
      }
    });
  };

  // Handle account selection
  const handleAccountSelect = (account) => {
    setFormData({
      ...formData,
      user_id: account.id,
      account_name: account.username,
      account_type: account.platform
    });
  };

  // Submit form data to Supabase
  const handleSubmit = async () => {
    try {
      setLoading(true);

      const userId = localStorage.getItem('userId');

      // Calculate next post date based on frequency and post days
      const nextPostDate = calculateNextPostDate(formData.post_days, formData.post_time);

      // Prepare the data for Supabase, mapping to existing fields where needed
      const automationData = {
        name: formData.name,
        account_description: formData.brand_description,
        account_goal: formData.brand_goal,
        account_type: formData.account_type,
        user_id: userId,
        account_name: formData.account_name,
        // Map the first post type to the legacy post_type field for backward compatibility
        post_type: formData.post_types[0] === 'ugc' ? 'meme' :
            formData.post_types[0] === 'talking_actor' ? 'talking_actor' : 'slideshow',
        // Store the full array in a new field
        post_types: formData.post_types,
        frequency: formData.frequency,
        post_days: formData.post_days,
        post_time: formData.post_time,
        // Map the first post style to the legacy post_style field for backward compatibility
        post_style: formData.post_styles[formData.post_types[0] || 'ugc'],
        // Store the full styles object in a new field
        post_styles: formData.post_styles,
        requires_approval: formData.requires_approval,
        content_variation: formData.content_variation,
        status: 'active', // Set to active by default when creating/updating
        next_post_date: nextPostDate,
        updated_at: new Date().toISOString()
      };

      if (isEditMode) {
        // Update existing automation
        const { error } = await supabase
            .from('automations')
            .update(automationData)
            .eq('id', id);

        if (error) throw error;

        navigate('/automation');
      } else {
        // Create new automation
        automationData.created_at = new Date().toISOString();

        const { error } = await supabase
            .from('automations')
            .insert([automationData]);

        if (error) throw error;

        navigate('/automation');
      }
    } catch (err) {
      console.error('Error saving automation:', err);
      setError('Failed to save automation. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Calculate the next post date and time based on selected days and time
  const calculateNextPostDate = (postDays, postTime) => {
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0 = Sunday, 1 = Monday, etc.

    // Map our post_days object to array indexes (0 = Sunday, etc.)
    const daysArray = [
      postDays.sunday,
      postDays.monday,
      postDays.tuesday,
      postDays.wednesday,
      postDays.thursday,
      postDays.friday,
      postDays.saturday
    ];

    // Find the next day that is selected
    let daysToAdd = 0;
    for (let i = 1; i <= 7; i++) {
      const checkDay = (dayOfWeek + i) % 7;
      if (daysArray[checkDay]) {
        daysToAdd = i;
        break;
      }
    }

    // If no days selected, default to tomorrow
    if (daysToAdd === 0) daysToAdd = 1;

    const nextDate = new Date();
    nextDate.setDate(today.getDate() + daysToAdd);

    // Set the post time
    if (postTime) {
      const [hours, minutes] = postTime.split(':').map(Number);
      nextDate.setHours(hours, minutes, 0, 0);
    }

    return nextDate.toISOString();
  };

  // Handle next/prev step navigation
  const nextStep = () => {
    if (currentStep < 4) {
      setCurrentStep(currentStep + 1);
      window.scrollTo(0, 0);
    } else {
      handleSubmit();
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
      window.scrollTo(0, 0);
    } else {
      navigate('/automation');
    }
  };

  // Check if current step is valid
  const isStepValid = () => {
    switch (currentStep) {
      case 1:
        return formData.name.trim() !== '' &&
            formData.brand_description.trim() !== '' &&
            formData.brand_goal.trim() !== '';
      case 2:
        // For now, we're making account selection optional/beta
        return true;
      case 3:
        return formData.post_types.length > 0 &&
            Object.values(formData.post_days).some(day => day);
      case 4:
        return Object.keys(formData.post_styles).some(type =>
            formData.post_types.includes(type) && formData.post_styles[type]
        );
      default:
        return false;
    }
  };

  // Render different form steps
  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return renderBrandDescriptionStep();
      case 2:
        return renderAccountSelectionStep();
      case 3:
        return renderPostDetailsStep();
      case 4:
        return renderStyleSettingsStep();
      default:
        return null;
    }
  };

  // Step 1: Brand Description
  const renderBrandDescriptionStep = () => (
      <div className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Automation Name</label>
          <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="E.g., Weekly Content Rotation"
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Describe Your Brand/Entity</label>
          <textarea
              name="brand_description"
              value={formData.brand_description}
              onChange={handleChange}
              placeholder="What is your brand about? E.g., ReelzGen helps creators automate high-quality video content for social media."
              className="w-full p-3 border border-gray-300 rounded-lg h-24 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">What's Your Content Goal?</label>
          <textarea
              name="brand_goal"
              value={formData.brand_goal}
              onChange={handleChange}
              placeholder="E.g., Generate awareness of our service, educate on features, and showcase success stories for increasing conversions."
              className="w-full p-3 border border-gray-300 rounded-lg h-24 focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
          />
        </div>
      </div>
  );

  // Step 2: Account Selection
  const renderAccountSelectionStep = () => (
      <div className="space-y-6">
        <div className="mb-4">
          <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-lg">
            <div className="flex items-center mb-2">
              <Lock size={20} className="text-yellow-600 mr-2" />
              <h3 className="text-md font-medium text-yellow-800">Coming Soon: Direct Publishing</h3>
            </div>
            <p className="text-sm text-yellow-700 mb-2">
              Auto-publishing to social accounts is in beta. Currently, your content will be ready for download or manual posting.
            </p>
            <p className="text-sm text-yellow-700">
              Join our <a href="#" className="text-yellow-900 font-semibold">waitlist</a> to get early access to direct publishing!
            </p>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-medium text-gray-800 mb-3">Select Account (Optional)</h3>

          {accounts.length === 0 ? (
              <div className="bg-gray-50 border border-gray-200 p-4 rounded-lg">
                <p className="text-sm text-gray-600">
                  You don't have any connected social accounts yet. You can add them later.
                </p>
                <button
                    onClick={() => navigate('/accounts')}
                    className="mt-2 text-sm font-medium text-purple-600 hover:text-purple-700"
                >
                  Connect Account
                </button>
              </div>
          ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {accounts.map((account) => (
                    <div
                        key={account.id}
                        onClick={() => handleAccountSelect(account)}
                        className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                            formData.user_id === account.id
                                ? 'border-purple-500 bg-purple-50'
                                : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                        }`}
                    >
                      <div className="flex items-center">
                        <div className="flex-shrink-0 mr-3">
                          {account.platform === 'instagram' ? (
                              <FaInstagram size={24} className="text-purple-600" />
                          ) : (
                              <FaTiktok size={24} className="text-purple-600" />
                          )}
                        </div>
                        <div className="flex-1">
                          <h4 className="text-sm font-medium text-gray-800">{account.username}</h4>
                          <p className="text-xs text-gray-500">
                            {account.platform.charAt(0).toUpperCase() + account.platform.slice(1)}
                          </p>
                        </div>
                        {formData.user_id === account.id && (
                            <div className="flex-shrink-0">
                              <Check size={20} className="text-purple-600" />
                            </div>
                        )}
                      </div>
                    </div>
                ))}
              </div>
          )}
        </div>
      </div>
  );

  // Step 3: Post Details
  const renderPostDetailsStep = () => (
      <div className="space-y-6">
        <div>
          <h3 className="text-lg font-medium text-gray-800 mb-3">Content Formats</h3>
          <p className="text-sm text-gray-500 mb-4">Select one or more content formats to create in rotation.</p>

          <div className="grid gap-4 md:grid-cols-3">
            {/* UGC-style Videos */}
            <div
                onClick={() => handlePostTypeToggle('ugc')}
                className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                    formData.post_types.includes('ugc')
                        ? 'border-purple-500 bg-purple-50'
                        : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                }`}
            >
              <div className="flex flex-col h-full">
                <div className="flex items-start mb-3">
                  <div className="flex-shrink-0 mr-3 bg-purple-100 p-2 rounded-md">
                    <MessageSquare size={20} className="text-purple-600" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-sm font-medium text-gray-800">UGC Testimonials</h4>
                  </div>
                  {formData.post_types.includes('ugc') && (
                      <div className="flex-shrink-0">
                        <Check size={20} className="text-purple-600" />
                      </div>
                  )}
                </div>
                <p className="text-xs text-gray-500 flex-grow">
                  Authentic testimonial-style videos with captions overlay. Great for engagement.
                </p>
                <div className="mt-3 bg-gray-50 p-2 rounded text-xs text-gray-600">
                  ~30 seconds
                </div>
              </div>
            </div>

            {/* Talking Avatar */}
            <div
                onClick={() => handlePostTypeToggle('talking_actor')}
                className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                    formData.post_types.includes('talking_actor')
                        ? 'border-purple-500 bg-purple-50'
                        : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                }`}
            >
              <div className="flex flex-col h-full">
                <div className="flex items-start mb-3">
                  <div className="flex-shrink-0 mr-3 bg-purple-100 p-2 rounded-md">
                    <Video size={20} className="text-purple-600" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-sm font-medium text-gray-800">Talking Avatars</h4>
                  </div>
                  {formData.post_types.includes('talking_actor') && (
                      <div className="flex-shrink-0">
                        <Check size={20} className="text-purple-600" />
                      </div>
                  )}
                </div>
                <p className="text-xs text-gray-500 flex-grow">
                  Professional spokesperson videos with AI avatars explaining your features or benefits.
                </p>
                <div className="mt-3 bg-gray-50 p-2 rounded text-xs text-gray-600">
                  ~60 seconds
                </div>
              </div>
            </div>

            {/* Narrated Slideshow */}
            <div
                onClick={() => handlePostTypeToggle('slideshow')}
                className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                    formData.post_types.includes('slideshow')
                        ? 'border-purple-500 bg-purple-50'
                        : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                }`}
            >
              <div className="flex flex-col h-full">
                <div className="flex items-start mb-3">
                  <div className="flex-shrink-0 mr-3 bg-purple-100 p-2 rounded-md">
                    <FileText size={20} className="text-purple-600" />
                  </div>
                  <div className="flex-1">
                    <h4 className="text-sm font-medium text-gray-800">Narrated Slideshows</h4>
                  </div>
                  {formData.post_types.includes('slideshow') && (
                      <div className="flex-shrink-0">
                        <Check size={20} className="text-purple-600" />
                      </div>
                  )}
                </div>
                <p className="text-xs text-gray-500 flex-grow">
                  Professional image sequences with voice narration explaining concepts or showcasing points.
                </p>
                <div className="mt-3 bg-gray-50 p-2 rounded text-xs text-gray-600">
                  ~45 seconds
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <div className="flex items-center">
              <input
                  type="checkbox"
                  id="content_variation"
                  name="content_variation"
                  checked={formData.content_variation}
                  onChange={handleChange}
                  className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
              />
              <label htmlFor="content_variation" className="ml-2 block text-sm font-medium text-gray-700">
                Rotate content formats
              </label>
            </div>
            <p className="mt-1 text-xs text-gray-500 pl-6">
              When enabled, we'll automatically rotate between your selected formats for variety.
            </p>
          </div>
        </div>

        <div className="mt-8">
          <h3 className="text-lg font-medium text-gray-800 mb-3">Publishing Schedule</h3>
          <div className="border border-gray-200 rounded-lg p-4">
            <div className="mb-6">
              <div className="flex items-center mb-3">
                <Calendar size={20} className="text-purple-600 mr-2" />
                <span className="text-sm font-medium text-gray-700">Select posting days</span>
              </div>
              <p className="text-xs text-gray-500 mb-4">Choose which days of the week you want your content to be posted.</p>

              <div className="grid grid-cols-7 gap-2">
                {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((day) => (
                    <div key={day} className="flex flex-col items-center">
                      <div
                          className={`flex items-center justify-center w-10 h-10 rounded-full cursor-pointer mb-1 ${
                              formData.post_days[day]
                                  ? 'bg-purple-600 text-white'
                                  : 'bg-gray-100 text-gray-700 hover:bg-purple-100'
                          }`}
                          onClick={() => {
                            setFormData({
                              ...formData,
                              post_days: {
                                ...formData.post_days,
                                [day]: !formData.post_days[day]
                              }
                            });
                          }}
                      >
                        {day.charAt(0).toUpperCase()}
                      </div>
                      <span className="text-xs text-gray-500 hidden sm:inline">{day.charAt(0).toUpperCase() + day.slice(1, 3)}</span>
                    </div>
                ))}
              </div>
            </div>

            <div className="mt-6">
              <div className="flex items-center mb-3">
                <Clock size={20} className="text-purple-600 mr-2" />
                <span className="text-sm font-medium text-gray-700">Posting Time</span>
              </div>

              <div className="relative">
                <input
                    type="time"
                    name="post_time"
                    value={formData.post_time}
                    onChange={handleChange}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                />
              </div>

              <p className="mt-1 text-xs text-gray-500">
                Posts will be scheduled for this time on the selected days.
              </p>
            </div>

            <div className="mt-6">
              <div className="flex items-center mb-3">
                <RotateCcw size={20} className="text-purple-600 mr-2" />
                <div className="text-sm font-medium text-gray-700">Posting Frequency</div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div
                    onClick={() => setFormData({ ...formData, frequency: 'daily' })}
                    className={`border rounded-lg p-3 cursor-pointer transition-colors ${
                        formData.frequency === 'daily'
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                    }`}
                >
                  <div className="flex items-center">
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-800">Daily</h4>
                    </div>
                    {formData.frequency === 'daily' && (
                        <div className="flex-shrink-0">
                          <Check size={16} className="text-purple-600" />
                        </div>
                    )}
                  </div>
                </div>

                <div
                    onClick={() => setFormData({ ...formData, frequency: 'weekly' })}
                    className={`border rounded-lg p-3 cursor-pointer transition-colors ${
                        formData.frequency === 'weekly'
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                    }`}
                >
                  <div className="flex items-center">
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-800">Weekly</h4>
                    </div>
                    {formData.frequency === 'weekly' && (
                        <div className="flex-shrink-0">
                          <Check size={16} className="text-purple-600" />
                        </div>
                    )}
                  </div>
                </div>

                <div
                    onClick={() => setFormData({ ...formData, frequency: 'biweekly' })}
                    className={`border rounded-lg p-3 cursor-pointer transition-colors ${
                        formData.frequency === 'biweekly'
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                    }`}
                >
                  <div className="flex items-center">
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-800">Bi-weekly</h4>
                    </div>
                    {formData.frequency === 'biweekly' && (
                        <div className="flex-shrink-0">
                          <Check size={16} className="text-purple-600" />
                        </div>
                    )}
                  </div>
                </div>
              </div>

              <p className="mt-2 text-xs text-gray-500">
                <span className="font-medium">Note:</span> Selecting multiple days with "Weekly" or "Bi-weekly" will still post on those days,
                but will alternate weeks based on the frequency.
              </p>
            </div>
          </div>
        </div>
      </div>
  );

  // Step 4: Style Settings
  const renderStyleSettingsStep = () => (
      <div className="space-y-6">
        {/* UGC Style Settings */}
        {formData.post_types.includes('ugc') && (
            <div>
              <h3 className="text-lg font-medium text-gray-800 mb-3">
                <MessageSquare size={18} className="inline-block mr-2 text-purple-600" />
                UGC Style
              </h3>
              <div className="grid gap-4 md:grid-cols-2">
                <div
                    onClick={() => handlePostStyleChange('ugc', 'humorous')}
                    className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                        formData.post_styles.ugc === 'humorous'
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                    }`}
                >
                  <div className="flex items-center">
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-800">Humorous</h4>
                      <p className="text-xs text-gray-500">
                        Funny and entertaining content that makes people laugh
                      </p>
                    </div>
                    {formData.post_styles.ugc === 'humorous' && (
                        <div className="flex-shrink-0">
                          <Check size={20} className="text-purple-600" />
                        </div>
                    )}
                  </div>
                </div>

                <div
                    onClick={() => handlePostStyleChange('ugc', 'inspirational')}
                    className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                        formData.post_styles.ugc === 'inspirational'
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                    }`}
                >
                  <div className="flex items-center">
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-800">Inspirational</h4>
                      <p className="text-xs text-gray-500">
                        Motivational content that inspires your audience
                      </p>
                    </div>
                    {formData.post_styles.ugc === 'inspirational' && (
                        <div className="flex-shrink-0">
                          <Check size={20} className="text-purple-600" />
                        </div>
                    )}
                  </div>
                </div>

                <div
                    onClick={() => handlePostStyleChange('ugc', 'educational')}
                    className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                        formData.post_styles.ugc === 'educational'
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                    }`}
                >
                  <div className="flex items-center">
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-800">Educational</h4>
                      <p className="text-xs text-gray-500">
                        Informative content that teaches your audience
                      </p>
                    </div>
                    {formData.post_styles.ugc === 'educational' && (
                        <div className="flex-shrink-0">
                          <Check size={20} className="text-purple-600" />
                        </div>
                    )}
                  </div>
                </div>

                <div
                    onClick={() => handlePostStyleChange('ugc', 'trendy')}
                    className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                        formData.post_styles.ugc === 'trendy'
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                    }`}
                >
                  <div className="flex items-center">
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-800">Trendy</h4>
                      <p className="text-xs text-gray-500">
                        Content based on current social media trends
                      </p>
                    </div>
                    {formData.post_styles.ugc === 'trendy' && (
                        <div className="flex-shrink-0">
                          <Check size={20} className="text-purple-600" />
                        </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
        )}

        {/* Talking Avatar Style Settings */}
        {formData.post_types.includes('talking_actor') && (
            <div className="mt-8">
              <h3 className="text-lg font-medium text-gray-800 mb-3">
                <Video size={18} className="inline-block mr-2 text-purple-600" />
                Talking Avatar Style
              </h3>
              <div className="grid gap-4 md:grid-cols-2">
                <div
                    onClick={() => handlePostStyleChange('talking_actor', 'professional')}
                    className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                        formData.post_styles.talking_actor === 'professional'
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                    }`}
                >
                  <div className="flex items-center">
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-800">Professional</h4>
                      <p className="text-xs text-gray-500">
                        Polished, expert tone perfect for business and formal topics
                      </p>
                    </div>
                    {formData.post_styles.talking_actor === 'professional' && (
                        <div className="flex-shrink-0">
                          <Check size={20} className="text-purple-600" />
                        </div>
                    )}
                  </div>
                </div>

                <div
                    onClick={() => handlePostStyleChange('talking_actor', 'conversational')}
                    className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                        formData.post_styles.talking_actor === 'conversational'
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                    }`}
                >
                  <div className="flex items-center">
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-800">Conversational</h4>
                      <p className="text-xs text-gray-500">
                        Friendly, casual tone like speaking to a friend
                      </p>
                    </div>
                    {formData.post_styles.talking_actor === 'conversational' && (
                        <div className="flex-shrink-0">
                          <Check size={20} className="text-purple-600" />
                        </div>
                    )}
                  </div>
                </div>

                <div
                    onClick={() => handlePostStyleChange('talking_actor', 'educational')}
                    className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                        formData.post_styles.talking_actor === 'educational'
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                    }`}
                >
                  <div className="flex items-center">
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-800">Educational</h4>
                      <p className="text-xs text-gray-500">
                        Clear, instructional style perfect for tutorials and guides
                      </p>
                    </div>
                    {formData.post_styles.talking_actor === 'educational' && (
                        <div className="flex-shrink-0">
                          <Check size={20} className="text-purple-600" />
                        </div>
                    )}
                  </div>
                </div>

                <div
                    onClick={() => handlePostStyleChange('talking_actor', 'enthusiastic')}
                    className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                        formData.post_styles.talking_actor === 'enthusiastic'
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                    }`}
                >
                  <div className="flex items-center">
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-800">Enthusiastic</h4>
                      <p className="text-xs text-gray-500">
                        Energetic, passionate delivery that captures attention
                      </p>
                    </div>
                    {formData.post_styles.talking_actor === 'enthusiastic' && (
                        <div className="flex-shrink-0">
                          <Check size={20} className="text-purple-600" />
                        </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
        )}

        {/* Slideshow Style Settings */}
        {formData.post_types.includes('slideshow') && (
            <div className="mt-8">
              <h3 className="text-lg font-medium text-gray-800 mb-3">
                <FileText size={18} className="inline-block mr-2 text-purple-600" />
                Slideshow Style
              </h3>
              <div className="grid gap-4 md:grid-cols-2">
                <div
                    onClick={() => handlePostStyleChange('slideshow', 'informative')}
                    className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                        formData.post_styles.slideshow === 'informative'
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                    }`}
                >
                  <div className="flex items-center">
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-800">Informative</h4>
                      <p className="text-xs text-gray-500">
                        Data-driven content that presents facts and insights
                      </p>
                    </div>
                    {formData.post_styles.slideshow === 'informative' && (
                        <div className="flex-shrink-0">
                          <Check size={20} className="text-purple-600" />
                        </div>
                    )}
                  </div>
                </div>

                <div
                    onClick={() => handlePostStyleChange('slideshow', 'storytelling')}
                    className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                        formData.post_styles.slideshow === 'storytelling'
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                    }`}
                >
                  <div className="flex items-center">
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-800">Storytelling</h4>
                      <p className="text-xs text-gray-500">
                        Narrative-driven content that tells a compelling story
                      </p>
                    </div>
                    {formData.post_styles.slideshow === 'storytelling' && (
                        <div className="flex-shrink-0">
                          <Check size={20} className="text-purple-600" />
                        </div>
                    )}
                  </div>
                </div>

                <div
                    onClick={() => handlePostStyleChange('slideshow', 'inspirational')}
                    className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                        formData.post_styles.slideshow === 'inspirational'
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                    }`}
                >
                  <div className="flex items-center">
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-800">Inspirational</h4>
                      <p className="text-xs text-gray-500">
                        Uplifting content that motivates and inspires
                      </p>
                    </div>
                    {formData.post_styles.slideshow === 'inspirational' && (
                        <div className="flex-shrink-0">
                          <Check size={20} className="text-purple-600" />
                        </div>
                    )}
                  </div>
                </div>

                <div
                    onClick={() => handlePostStyleChange('slideshow', 'tutorial')}
                    className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                        formData.post_styles.slideshow === 'tutorial'
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-200 hover:border-purple-300 hover:bg-purple-50/50'
                    }`}
                >
                  <div className="flex items-center">
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-gray-800">Tutorial</h4>
                      <p className="text-xs text-gray-500">
                        Step-by-step guidance that teaches a process or skill
                      </p>
                    </div>
                    {formData.post_styles.slideshow === 'tutorial' && (
                        <div className="flex-shrink-0">
                          <Check size={20} className="text-purple-600" />
                        </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
        )}

        <div className="mt-8 bg-gray-50 p-4 rounded-lg">
          <h3 className="text-lg font-medium text-gray-800 mb-3">
            <Zap size={18} className="inline-block mr-2 text-purple-600" />
            Content Summary
          </h3>
          <div className="space-y-2">
            {formData.post_types.map(type => (
                <div key={type} className="flex items-center text-sm">
                  <div className="w-4 h-4 bg-purple-500 rounded-full mr-2"></div>
                  <span>
                {type === 'ugc' ? 'UGC Testimonials' :
                    type === 'talking_actor' ? 'Talking Avatars' : 'Narrated Slideshows'} -
                <span className="font-medium ml-1">
                  {formData.post_styles[type] || 'Default'} style
                </span>
              </span>
                </div>
            ))}

            <div className="flex items-center text-sm">
              <div className="w-4 h-4 bg-green-500 rounded-full mr-2"></div>
              <span>
              {formData.frequency.charAt(0).toUpperCase() + formData.frequency.slice(1)} posts at {formData.post_time}
            </span>
            </div>

            <div className="flex items-center text-sm">
              <div className="w-4 h-4 bg-blue-500 rounded-full mr-2"></div>
              <span>
              {Object.entries(formData.post_days)
                  .filter(([_, enabled]) => enabled)
                  .map(([day]) => day.charAt(0).toUpperCase() + day.slice(1))
                  .join(', ') || 'No days selected'}
            </span>
            </div>
          </div>
        </div>

        <div className="mt-6">
          <div className="flex items-center">
            <input
                type="checkbox"
                id="requires_approval"
                name="requires_approval"
                checked={formData.requires_approval}
                onChange={handleChange}
                className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
            />
            <label htmlFor="requires_approval" className="ml-2 block text-sm text-gray-700">
              Require approval before posting
            </label>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            If enabled, you'll need to review and approve content before it's ready for use.
          </p>
        </div>
      </div>
  );

  // Main component render
  return (
      <div className="flex h-screen bg-gray-50">
        <Sidebar />

        <div className="flex-1 flex flex-col overflow-hidden">
          <Header />

          <main className="flex-1 overflow-y-auto py-6">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
              {/* Breadcrumb */}
              <div className="flex items-center text-sm text-gray-500 mb-6">
                <button
                    onClick={() => navigate('/automation')}
                    className="flex items-center hover:text-purple-600"
                >
                  <Home size={16} className="mr-1" />
                  Automation
                </button>
                <ChevronRight size={16} className="mx-2" />
                <span className="text-gray-900">{isEditMode ? 'Edit Automation' : 'New Automation'}</span>
              </div>

              {/* Title */}
              <div className="mb-8">
                <h1 className="text-2xl font-bold text-gray-900">
                  {isEditMode ? 'Edit Automation' : 'Create New Automation'}
                </h1>
                <p className="text-sm text-gray-500 mt-1">
                  Set up an automated content engine to consistently create videos for your brand
                </p>
              </div>

              {/* Progress Indicators */}
              <div className="mb-8">
                <div className="flex items-center justify-between">
                  <div className="flex-1 flex">
                    {[1, 2, 3, 4].map((step) => (
                        <div key={step} className="flex-1 relative">
                          <div
                              className={`h-1 ${
                                  step <= currentStep ? 'bg-purple-500' : 'bg-gray-200'
                              }`}
                          />
                          <div
                              className={`absolute top-0 -ml-2 flex items-center justify-center w-4 h-4 rounded-full border ${
                                  step < currentStep
                                      ? 'border-purple-500 bg-purple-500 text-white'
                                      : step === currentStep
                                          ? 'border-purple-500 bg-white text-purple-500'
                                          : 'border-gray-300 bg-white text-gray-500'
                              }`}
                          >
                            {step < currentStep ? (
                                <Check size={12} />
                            ) : (
                                <span className="text-xs">{step}</span>
                            )}
                          </div>
                        </div>
                    ))}
                  </div>
                </div>

                {/* Step labels */}
                <div className="flex justify-between text-xs mt-2">
                  <div className={`${currentStep === 1 ? 'text-purple-600 font-medium' : 'text-gray-500'}`}>
                    Brand Details
                  </div>
                  <div className={`${currentStep === 2 ? 'text-purple-600 font-medium' : 'text-gray-500'}`}>
                    Account Setup
                  </div>
                  <div className={`${currentStep === 3 ? 'text-purple-600 font-medium' : 'text-gray-500'}`}>
                    Content Settings
                  </div>
                  <div className={`${currentStep === 4 ? 'text-purple-600 font-medium' : 'text-gray-500'}`}>
                    Content Style
                  </div>
                </div>
              </div>

              {/* Error message */}
              {error && (
                  <div className="mb-6 bg-red-50 border border-red-200 text-red-800 rounded-lg p-4">
                    {error}
                  </div>
              )}

              {/* Form content */}
              <div className="bg-white shadow rounded-lg p-6 mb-6">
                {renderStep()}
              </div>

              {/* Navigation buttons */}
              <div className="flex justify-between">
                <button
                    onClick={prevStep}
                    className="flex items-center text-gray-700 hover:text-purple-600"
                >
                  <ArrowLeft size={16} className="mr-1" />
                  {currentStep === 1 ? 'Cancel' : 'Previous Step'}
                </button>

                <button
                    onClick={nextStep}
                    disabled={!isStepValid() || loading}
                    className={`flex items-center px-4 py-2 rounded-lg ${
                        isStepValid() && !loading
                            ? 'bg-purple-600 text-white hover:bg-purple-700'
                            : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    }`}
                >
                  {loading ? (
                      'Processing...'
                  ) : currentStep === 4 ? (
                      <>
                        <Save size={16} className="mr-1" />
                        {isEditMode ? 'Update Automation' : 'Create Automation'}
                      </>
                  ) : (
                      <>
                        Next Step
                        <ArrowRight size={16} className="ml-1" />
                      </>
                  )}
                </button>
              </div>
            </div>
          </main>
        </div>
      </div>
  );
}