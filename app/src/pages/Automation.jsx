import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Home,
  ChevronRight,
  Plus,
  Calendar,
  Settings,
  Edit,
  ArrowLeft,
  Clock,
  CheckCircle,
  AlertCircle,
  Trash,
  Pause,
  Play
} from 'lucide-react';
import supabase from '../../utils/supabase.ts';

// Import local components
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';

export default function Automation() {
  const navigate = useNavigate();
  
  // State management
  const [automations, setAutomations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isFirstTimeUser, setIsFirstTimeUser] = useState(false);

  // Fetch automations from Supabase
  const fetchAutomations = async () => {
    try {
      setLoading(true);
      
      // Get user ID from localStorage or context
      const userId = localStorage.getItem('userId');
      
      // Fetch automations for this user
      const { data, error: fetchError } = await supabase
        .from('automations')
        .select('*')
        .eq('user_id', userId);
      
      if (fetchError) throw fetchError;
      
      setAutomations(data || []);
      
      // Check if first-time user
      setIsFirstTimeUser(data.length === 0);
      
      setError(null);
    } catch (err) {
      console.error('Error fetching automations:', err);
      setError('Failed to load automations. Please try again.');
      setAutomations([]);
    } finally {
      setLoading(false);
    }
  };

  // Initial fetch and set up real-time subscription
  useEffect(() => {
    fetchAutomations();
    
    // Set up real-time subscription to automations table
    const subscription = supabase
      .channel('automations_changes')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'automations' 
      }, (payload) => {
        console.log('Change received!', payload);
        fetchAutomations(); // Refresh automations when changes occur
      })
      .subscribe();
    
    // Clean up subscription
    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Status badge component
  const StatusBadge = ({ status }) => {
    let color, Icon, label;
    
    switch (status) {
      case 'active':
        color = 'bg-green-100 text-green-800';
        Icon = Play;
        label = 'Active';
        break;
      case 'paused':
        color = 'bg-yellow-100 text-yellow-800';
        Icon = Pause;
        label = 'Paused';
        break;
      case 'error':
        color = 'bg-red-100 text-red-800';
        Icon = AlertCircle;
        label = 'Error';
        break;
      default:
        color = 'bg-gray-100 text-gray-800';
        Icon = Clock;
        label = 'Draft';
    }
    
    return (
      <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${color}`}>
        <Icon size={12} className="mr-1" />
        {label}
      </div>
    );
  };

  // First-time user onboarding component
  const FirstTimeOnboarding = () => (
    <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center text-center">
      <div className="bg-purple-100 p-4 rounded-full mb-4">
        <Calendar size={32} className="text-purple-600" />
      </div>
      <h2 className="text-2xl font-bold text-gray-800 mb-2">Welcome to ReelzGen Automation</h2>
      <p className="text-gray-600 mb-6 max-w-md">
        Let's get you started with your first automation campaign. Automate your content creation and posting with just a few clicks.
      </p>
      <button 
        onClick={() => navigate('/automation/new')}
        className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 inline-flex items-center font-medium"
      >
        <Plus size={18} className="mr-2" />
        Create Your First Automation
      </button>
    </div>
  );

  // Automation card component
  const AutomationCard = ({ automation }) => (
    <div className="bg-white rounded-lg overflow-hidden shadow-sm border border-gray-100 flex flex-col">
      <div className="p-5 border-b border-gray-100">
        <div className="flex justify-between items-start mb-2">
          <h3 className="text-lg font-medium text-gray-800">
            {automation.name}
          </h3>
          <StatusBadge status={automation.status} />
        </div>
        
        {/* Account info */}
        <div className="flex items-center text-sm text-gray-500 mb-1">
          {automation.account_type === 'instagram' && (
            <span className="mr-2">Instagram</span>
          )}
          {automation.account_type === 'tiktok' && (
            <span className="mr-2">TikTok</span>
          )}
          <span className="font-medium">{automation.account_name}</span>
        </div>
        
        {/* Description */}
        <p className="text-sm text-gray-600 mb-3 line-clamp-2">
          {automation.description}
        </p>
        
        {/* Post type and frequency */}
        <div className="flex flex-wrap gap-2 mb-3">
          <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded text-xs">
            {automation.post_type === 'meme' ? 'Meme Reels' : 'SlideShow Reels'}
          </span>
          <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded text-xs">
            {automation.frequency}
          </span>
        </div>
        
        {/* Stats */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-gray-50 p-2 rounded">
            <p className="text-xs text-gray-500">Posts</p>
            <p className="font-medium text-gray-800">{automation.posts_count || 0}</p>
          </div>
          <div className="bg-gray-50 p-2 rounded">
            <p className="text-xs text-gray-500">Next Post</p>
            <p className="font-medium text-gray-800">
              {automation.next_post_date ? new Date(automation.next_post_date).toLocaleDateString() : 'N/A'}
            </p>
          </div>
          <div className="bg-gray-50 p-2 rounded">
            <p className="text-xs text-gray-500">Created</p>
            <p className="font-medium text-gray-800">
              {new Date(automation.created_at).toLocaleDateString()}
            </p>
          </div>
        </div>
      </div>
      
      {/* Actions */}
      <div className="p-4 mt-auto bg-gray-50 flex justify-between">
        <button
          onClick={() => navigate(`/automation/${automation.id}`)}
          className="text-sm text-gray-600 hover:text-gray-800 font-medium"
        >
          View Details
        </button>
        
        <div className="flex space-x-2">
          {automation.status === 'active' ? (
            <button
              onClick={() => updateStatus(automation.id, 'paused')}
              className="p-1.5 bg-yellow-50 text-yellow-700 rounded hover:bg-yellow-100"
              title="Pause automation"
            >
              <Pause size={16} />
            </button>
          ) : (
            <button
              onClick={() => updateStatus(automation.id, 'active')}
              className="p-1.5 bg-green-50 text-green-700 rounded hover:bg-green-100"
              title="Activate automation"
            >
              <Play size={16} />
            </button>
          )}
          
          <button
            onClick={() => navigate(`/automation/${automation.id}/edit`)}
            className="p-1.5 bg-blue-50 text-blue-700 rounded hover:bg-blue-100"
            title="Edit automation"
          >
            <Edit size={16} />
          </button>
          
          <button
            onClick={() => handleDelete(automation.id)}
            className="p-1.5 bg-red-50 text-red-700 rounded hover:bg-red-100"
            title="Delete automation"
          >
            <Trash size={16} />
          </button>
        </div>
      </div>
    </div>
  );

  // Update automation status
  const updateStatus = async (id, status) => {
    try {
      const { error } = await supabase
        .from('automations')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', id);
      
      if (error) throw error;
    } catch (err) {
      console.error('Error updating automation status:', err);
      setError('Failed to update automation status. Please try again.');
    }
  };

  // Delete automation
  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this automation?')) return;
    
    try {
      const { error } = await supabase
        .from('automations')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    } catch (err) {
      console.error('Error deleting automation:', err);
      setError('Failed to delete automation. Please try again.');
    }
  };

  return (
    <div className="flex w-screen h-screen overflow-hidden bg-gray-50">
      <Header />
      <div className="hidden sm:block">
        <Sidebar />
      </div>
      <main className="flex-1 flex flex-col w-full h-full overflow-auto">
        <div className="flex flex-col gap-6 px-4 pt-16 pb-6 md:px-8 md:pt-12 md:pb-6">
          {/* Breadcrumb navigation */}
          <div className="flex items-center">
            <nav className="pl-0" aria-label="breadcrumbs">
              <ol className="flex items-center text-sm">
                <li>
                  <a href="/dashboard" aria-label="Home" className="text-gray-500 hover:text-gray-700">
                    <Home size={16} />
                  </a>
                </li>
                <li className="mx-1">
                  <ChevronRight size={14} className="text-gray-400" />
                </li>
                <li>
                  <a href="/dashboard" className="text-gray-500 hover:text-gray-700 text-xs font-medium">
                    AI Studio
                  </a>
                </li>
                <li className="mx-1">
                  <ChevronRight size={14} className="text-gray-400" />
                </li>
                <li>
                  <span className="text-gray-800 text-xs font-medium">Automation</span>
                </li>
              </ol>
            </nav>
          </div>
          
          {/* Back button */}
          <div>
            <a href="/dashboard" className="inline-flex items-center text-sm text-gray-600 hover:text-gray-800">
              <ArrowLeft size={16} className="mr-1" />
              Back to dashboard
            </a>
          </div>
          
          {/* Page Header */}
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">Automation</h1>
              <p className="text-gray-500 mt-1">
                Create and manage your content automation campaigns
              </p>
            </div>


            {!isFirstTimeUser && (

                <div className="flex space-x-2">
                <button
                    onClick={() => navigate('/calendar')}
                    className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 inline-flex items-center"
                >
                  <Calendar size={16} className="mr-2"/>
                  Content Calendar
                </button>

              <button
              onClick={() => navigate('/automation/new')}
            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 inline-flex items-center"
          >
            <Plus size={16} className="mr-2"/>
            New Automation
          </button>
                </div>

          )}
          </div>

          {/* Error display */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg">
              <p className="font-medium">Error</p>
              <p className="text-sm">{error}</p>
            </div>
          )}

          {/* Loading state */}
          {loading && (
            <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center justify-center">
              <div className="animate-spin w-12 h-12 border-4 border-purple-200 rounded-full border-t-purple-600 mb-4"></div>
              <h3 className="text-lg font-medium text-gray-800">Loading your automations...</h3>
              <p className="text-gray-500 mt-1">Please wait while we fetch your automation campaigns</p>
            </div>
          )}
          
          {/* First-time user onboarding */}
          {!loading && isFirstTimeUser && <FirstTimeOnboarding />}
          
          {/* Automations grid */}
          {!loading && !isFirstTimeUser && automations.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {automations.map((automation) => (
                <AutomationCard key={automation.id} automation={automation} />
              ))}
            </div>
          )}
          
          {/* Empty state (not first time, but no automations) */}
          {!loading && !isFirstTimeUser && automations.length === 0 && (
            <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center text-center">
              <div className="bg-gray-100 p-4 rounded-full mb-4">
                <Calendar size={32} className="text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-800">No automation campaigns found</h3>
              <p className="text-gray-500 mt-1 mb-4">
                You haven't created any automation campaigns yet. Get started now!
              </p>
              <button 
                onClick={() => navigate('/automation/new')}
                className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 inline-flex items-center"
              >
                <Plus size={16} className="mr-2" />
                Create Automation Campaign
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}