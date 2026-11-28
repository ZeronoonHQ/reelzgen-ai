import React, { useState, useEffect } from 'react';
import { X, Save, User, Bell, Sun, Moon, Check, ChevronDown, Loader2, Camera, Trash2 } from 'lucide-react';
import supabase from '../../../utils/supabase';
import { uploadProfileImage, deleteProfileImage, updateProfileImageInDB } from './profileImageUtils';

interface ProfileData {
    profileName: string;
    username: string;
    status: string;
    about: string;
    profileImage: string;
}

interface NotificationSettings {
    emailNotifications: boolean;
    pushNotifications: boolean;
    inAppNotifications: boolean;
    marketingEmails: boolean;
}

interface SettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    initialTab?: 'profile' | 'notification' | 'appearance';
}

const SettingsModal: React.FC<SettingsModalProps> = ({
                                                         isOpen,
                                                         onClose,
                                                         initialTab = 'profile'
                                                     }) => {
    const [activeTab, setActiveTab] = useState<'profile' | 'notification' | 'appearance'>(initialTab);
    const [isDarkMode, setIsDarkMode] = useState<boolean>(false);
    const [fontSize, setFontSize] = useState<string>('16px');
    const [zoomLevel, setZoomLevel] = useState<string>('100');
    const [isClosing, setIsClosing] = useState<boolean>(false);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
    const [userId, setUserId] = useState<string | null>(null);

    // Image upload states
    const [isUploading, setIsUploading] = useState<boolean>(false);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [originalImage, setOriginalImage] = useState<string | null>(null);

    // Profile state
    const [profileData, setProfileData] = useState<ProfileData>({
        profileName: 'ReelzGen User',
        username: 'reelzgenuser',
        status: 'Active',
        about: 'Creating awesome content with ReelzGen!',
        profileImage: 'https://img.freepik.com/free-photo/view-3d-confident-businessman_23-2150709932.jpg?semt=ais_hybrid'
    });

    // Mock notification settings
    const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>({
        emailNotifications: true,
        pushNotifications: false,
        inAppNotifications: true,
        marketingEmails: false
    });

    useEffect(() => {
        // Reset the closing state when modal opens
        if (isOpen) {
            setIsClosing(false);
            setSaveError(null);
            setSaveSuccess(false);
            fetchUserData();
        }

        // Set active tab when initialTab changes
        if (isOpen && initialTab) {
            setActiveTab(initialTab);
        }
    }, [isOpen, initialTab]);

    // Handle escape key
    useEffect(() => {
        const handleEscKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && isOpen) {
                handleClose();
            }
        };

        document.addEventListener('keydown', handleEscKey);
        return () => document.removeEventListener('keydown', handleEscKey);
    }, [isOpen]);

    // Fetch user data from Supabase
    const fetchUserData = async () => {
        try {
            setIsLoading(true);

            // Get the current authenticated user
            const { data: { user }, error: userError } = await supabase.auth.getUser();

            if (userError || !user) {
                console.error('Error fetching user or user not logged in:', userError?.message);
                setIsLoading(false);
                return;
            }

            // Store user ID for image upload operations
            setUserId(user.id);

            // Fetch the user's profile data from the users table
            const { data: userData, error: profileError } = await supabase
                .from('users')
                .select('*')
                .eq('id', user.id)
                .single();

            if (profileError) {
                console.error('Error fetching profile data:', profileError.message);
                setIsLoading(false);
                return;
            }

            if (userData) {
                const profileImage = userData.profile_image || 'https://img.freepik.com/free-photo/view-3d-confident-businessman_23-2150709932.jpg?semt=ais_hybrid';

                // Store original image URL for change detection
                setOriginalImage(profileImage);

                // Update profile data state with data from database
                setProfileData({
                    profileName: userData.display_name || 'ReelzGen User',
                    username: userData.id.substring(0, 8) || 'reelzgenuser', // Using a part of the UUID as a fallback username
                    status: 'Active', // This field doesn't exist in the DB schema, using a default
                    about: 'Creating awesome content with ReelzGen!', // This field doesn't exist in the DB schema, using a default
                    profileImage
                });
            }

        } catch (error) {
            console.error('Unexpected error fetching user data:', error);
        } finally {
            setIsLoading(false);
        }
    };

    // Save user data to Supabase
    const saveUserData = async () => {
        try {
            setIsSaving(true);
            setSaveError(null);
            setSaveSuccess(false);

            if (!userId) {
                setSaveError('User ID not found. Please try logging in again.');
                return;
            }

            // Update the profile data in the database
            const { error: updateError } = await supabase
                .from('users')
                .update({
                    display_name: profileData.profileName,
                    profile_image: profileData.profileImage
                    // Add more fields as they become available in your schema
                })
                .eq('id', userId);

            if (updateError) {
                setSaveError(`Error saving profile: ${updateError.message}`);
                return;
            }

            setSaveSuccess(true);

            // Wait a moment before closing to show success state
            setTimeout(() => {
                handleClose();
            }, 1500);

        } catch (error: any) {
            console.error('Unexpected error saving user data:', error);
            setSaveError('An unexpected error occurred while saving');
        } finally {
            setIsSaving(false);
        }
    };

    // Handle profile image change with Supabase Storage upload
    const handleProfileImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !userId) return;

        try {
            setIsUploading(true);
            setUploadError(null);

            // Upload the image to Supabase Storage
            const imageUrl = await uploadProfileImage(file, userId);

            // Update profile data with the new image URL
            setProfileData(prev => ({ ...prev, profileImage: imageUrl }));

        } catch (error: any) {
            setUploadError(error.message || 'Failed to upload image');
            console.error('Profile image upload error:', error);
        } finally {
            setIsUploading(false);
        }
    };

    // Handle profile image deletion
    const handleDeleteProfileImage = async () => {
        try {
            if (!userId) return;

            setIsUploading(true);
            setUploadError(null);

            // If the image is not the default one and we have the original image URL
            if (profileData.profileImage &&
                !profileData.profileImage.includes('freepik.com') &&
                profileData.profileImage === originalImage) {

                // Delete the image from storage
                await deleteProfileImage(profileData.profileImage, userId);
            }

            // Set to default image
            const defaultImage = 'https://img.freepik.com/free-photo/view-3d-confident-businessman_23-2150709932.jpg?semt=ais_hybrid';

            // Update profile data with default image
            setProfileData(prev => ({ ...prev, profileImage: defaultImage }));

        } catch (error: any) {
            setUploadError(error.message || 'Failed to delete image');
            console.error('Profile image deletion error:', error);
        } finally {
            setIsUploading(false);
        }
    };

    if (!isOpen && !isClosing) return null;

    const handleTabChange = (tab: 'profile' | 'notification' | 'appearance') => {
        setActiveTab(tab);
    };

    const handleClose = () => {
        setIsClosing(true);
        setTimeout(() => {
            onClose();
        }, 300); // Duration of fade-out animation
    };

    const handleSaveChanges = () => {
        saveUserData();
    };

    return (
        <div
            className={`fixed inset-0 flex items-center justify-center z-50 transition-all duration-300 ${
                isClosing ? 'opacity-0' : 'opacity-100'
            }`}
            onClick={handleClose}
        >
            <div className="absolute inset-0 backdrop-blur-sm bg-black/30 transition-opacity duration-300"></div>
            <div
                className={`bg-white dark:bg-gray-900 rounded-xl w-full max-w-4xl flex overflow-hidden shadow-2xl relative transition-all duration-300 ${
                    isClosing ? 'translate-y-4 scale-95 opacity-0' : 'translate-y-0 scale-100 opacity-100'
                }`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Sidebar */}
                <div className="w-64 border-r border-gray-200 dark:border-gray-700">
                    <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                        <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100">Settings</h2>
                        <div className="mt-2 relative">
                            <input
                                type="text"
                                placeholder="Search settings..."
                                className="w-full px-3 py-2 text-sm bg-gray-100 dark:bg-gray-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                    </div>

                    {/* Settings navigation */}
                    <nav className="p-2">
                        <ul>
                            <li>
                                <button
                                    onClick={() => handleTabChange('profile')}
                                    className={`flex items-center w-full px-3 py-2 text-left rounded-lg transition-colors duration-200 ${
                                        activeTab === 'profile'
                                            ? 'bg-blue-500 text-white'
                                            : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800'
                                    }`}
                                >
                                    <User className="w-5 h-5 mr-3" />
                                    <span>Profile</span>
                                </button>
                            </li>
                            <li className="mt-1">
                                <button
                                    onClick={() => handleTabChange('notification')}
                                    className={`flex items-center w-full px-3 py-2 text-left rounded-lg transition-colors duration-200 ${
                                        activeTab === 'notification'
                                            ? 'bg-blue-500 text-white'
                                            : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800'
                                    }`}
                                >
                                    <Bell className="w-5 h-5 mr-3" />
                                    <span>Notification</span>
                                </button>
                            </li>
                            <li className="mt-1">
                                <button
                                    onClick={() => handleTabChange('appearance')}
                                    className={`flex items-center w-full px-3 py-2 text-left rounded-lg transition-colors duration-200 ${
                                        activeTab === 'appearance'
                                            ? 'bg-blue-500 text-white'
                                            : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800'
                                    }`}
                                >
                                    <Sun className="w-5 h-5 mr-3" />
                                    <span>Appearance</span>
                                </button>
                            </li>
                        </ul>
                    </nav>
                </div>

                {/* Content Area */}
                <div className="flex-1 flex flex-col">
                    {/* Header with close button */}
                    <div className="flex justify-between items-center p-4 border-b border-gray-200 dark:border-gray-700">
                        <h3 className="text-lg font-medium text-gray-800 dark:text-gray-100">
                            {activeTab === 'profile' && 'Profile Settings'}
                            {activeTab === 'notification' && 'Notification Settings'}
                            {activeTab === 'appearance' && 'Appearance Settings'}
                        </h3>
                        <button
                            onClick={handleClose}
                            className="p-1 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                        </button>
                    </div>

                    {/* Loading state */}
                    {isLoading ? (
                        <div className="flex-1 flex items-center justify-center">
                            <div className="flex flex-col items-center space-y-2">
                                <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                                <p className="text-gray-600 dark:text-gray-400">Loading your settings...</p>
                            </div>
                        </div>
                    ) : (
                        /* Tab content */
                        <div className="flex-1 overflow-y-auto p-6">
                            {activeTab === 'profile' && (
                                <div className="animate-fadeIn">
                                    {/* Profile Picture Section */}
                                    <div className="mb-8">
                                        <h4 className="text-lg font-medium mb-4 text-gray-800 dark:text-gray-100">Profile picture</h4>
                                        <div className="flex items-center">
                                            <div className="relative">
                                                <div className="w-20 h-20 rounded-full bg-blue-100 flex items-center justify-center overflow-hidden border-2 border-white dark:border-gray-700 shadow">
                                                    {isUploading ? (
                                                        <div className="absolute inset-0 bg-gray-800/50 flex items-center justify-center">
                                                            <Loader2 className="w-8 h-8 text-white animate-spin" />
                                                        </div>
                                                    ) : profileData.profileImage ? (
                                                        <img src={profileData.profileImage} alt="Profile" className="w-full h-full object-cover" />
                                                    ) : (
                                                        <span className="text-3xl text-blue-500 font-bold">
                                                            {profileData.profileName.charAt(0)}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="absolute -bottom-1 -right-1">
                                                    <div className="bg-blue-500 rounded-full p-1 shadow">
                                                        <Check className="w-4 h-4 text-white" />
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="ml-4">
                                                <label className={`px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors mr-2 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer flex items-center ${
                                                    isUploading ? 'opacity-50 cursor-not-allowed' : ''
                                                }`}>
                                                    <Camera className="w-4 h-4 mr-2" />
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        className="hidden"
                                                        onChange={handleProfileImageChange}
                                                        disabled={isUploading}
                                                    />
                                                    Change picture
                                                </label>
                                                <button
                                                    className={`px-4 py-2 text-red-500 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors dark:bg-gray-800 dark:border-gray-700 dark:hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-red-500 flex items-center ${
                                                        isUploading ? 'opacity-50 cursor-not-allowed' : ''
                                                    }`}
                                                    onClick={handleDeleteProfileImage}
                                                    disabled={isUploading}
                                                >
                                                    <Trash2 className="w-4 h-4 mr-2" />
                                                    Delete picture
                                                </button>
                                            </div>
                                        </div>
                                        {uploadError && (
                                            <div className="mt-2 text-sm text-red-500">
                                                {uploadError}
                                            </div>
                                        )}
                                    </div>

                                    {/* Profile Name */}
                                    <div className="mb-6">
                                        <h4 className="text-lg font-medium mb-4 text-gray-800 dark:text-gray-100">Profile name</h4>
                                        <input
                                            type="text"
                                            value={profileData.profileName}
                                            onChange={(e) => setProfileData({ ...profileData, profileName: e.target.value })}
                                            className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                    </div>

                                    {/* Username */}
                                    <div className="mb-6">
                                        <h4 className="text-lg font-medium mb-4 text-gray-800 dark:text-gray-100">Username</h4>
                                        <div className="flex">
                                            <span className="inline-flex items-center px-3 py-3 text-sm text-gray-500 bg-gray-100 dark:bg-gray-700 dark:text-gray-400 border border-r-0 border-gray-300 dark:border-gray-600 rounded-l-lg">
                                                reelzgen.com/
                                            </span>
                                            <input
                                                type="text"
                                                value={profileData.username}
                                                onChange={(e) => setProfileData({ ...profileData, username: e.target.value })}
                                                className="flex-1 p-3 border border-gray-300 dark:border-gray-600 rounded-r-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                disabled // Username is not stored in the DB schema, so disabling for now
                                            />
                                        </div>
                                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                                            Username cannot be changed at this time
                                        </p>
                                    </div>

                                    {/* Status */}
                                    <div className="mb-6">
                                        <h4 className="text-lg font-medium mb-4 text-gray-800 dark:text-gray-100">Status</h4>
                                        <input
                                            type="text"
                                            value={profileData.status}
                                            onChange={(e) => setProfileData({ ...profileData, status: e.target.value })}
                                            className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            disabled // Status is not stored in the DB schema, so disabling for now
                                        />
                                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                                            Status updates are coming soon
                                        </p>
                                    </div>

                                    {/* About Me */}
                                    <div className="mb-6">
                                        <h4 className="text-lg font-medium mb-4 text-gray-800 dark:text-gray-100">About me</h4>
                                        <textarea
                                            value={profileData.about}
                                            onChange={(e) => setProfileData({ ...profileData, about: e.target.value })}
                                            className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 h-24 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            placeholder="Tell us about yourself..."
                                            disabled // About field is not stored in the DB schema, so disabling for now
                                        />
                                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                                            About me section is coming soon
                                        </p>
                                    </div>
                                </div>
                            )}

                            {activeTab === 'notification' && (
                                <div className="animate-fadeIn">
                                    <div className="mb-6">
                                        <h4 className="text-lg font-medium mb-4 text-gray-800 dark:text-gray-100">Email Notifications</h4>
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between">
                                                <span className="text-gray-700 dark:text-gray-300">New comments and replies</span>
                                                <label className="relative inline-flex items-center cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={notificationSettings.emailNotifications}
                                                        onChange={() => setNotificationSettings({
                                                            ...notificationSettings,
                                                            emailNotifications: !notificationSettings.emailNotifications
                                                        })}
                                                        className="sr-only peer"
                                                    />
                                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
                                                </label>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <span className="text-gray-700 dark:text-gray-300">New followers</span>
                                                <label className="relative inline-flex items-center cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={notificationSettings.pushNotifications}
                                                        onChange={() => setNotificationSettings({
                                                            ...notificationSettings,
                                                            pushNotifications: !notificationSettings.pushNotifications
                                                        })}
                                                        className="sr-only peer"
                                                    />
                                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
                                                </label>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mb-6">
                                        <h4 className="text-lg font-medium mb-4 text-gray-800 dark:text-gray-100">Push Notifications</h4>
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between">
                                                <span className="text-gray-700 dark:text-gray-300">New activity</span>
                                                <label className="relative inline-flex items-center cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={notificationSettings.inAppNotifications}
                                                        onChange={() => setNotificationSettings({
                                                            ...notificationSettings,
                                                            inAppNotifications: !notificationSettings.inAppNotifications
                                                        })}
                                                        className="sr-only peer"
                                                    />
                                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
                                                </label>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <span className="text-gray-700 dark:text-gray-300">Marketing updates</span>
                                                <label className="relative inline-flex items-center cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={notificationSettings.marketingEmails}
                                                        onChange={() => setNotificationSettings({
                                                            ...notificationSettings,
                                                            marketingEmails: !notificationSettings.marketingEmails
                                                        })}
                                                        className="sr-only peer"
                                                    />
                                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
                                                </label>
                                            </div>
                                        </div>
                                    </div>

                                    <p className="mt-4 text-sm text-gray-500 dark:text-gray-400 p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                                        Note: Notification preferences will be saved in a future update.
                                    </p>
                                </div>
                            )}

                            {activeTab === 'appearance' && (
                                <div className="animate-fadeIn">
                                    <div className="mb-8">
                                        <h4 className="text-lg font-medium mb-4 text-gray-800 dark:text-gray-100">Preference mode</h4>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div
                                                className={`border rounded-lg p-4 cursor-pointer transition-all flex flex-col items-center 
                                            ${!isDarkMode ? 'border-blue-500 ring-2 ring-blue-500' : 'border-gray-200 dark:border-gray-700'}`}
                                                onClick={() => setIsDarkMode(false)}
                                            >
                                                <div className="w-full h-32 bg-gray-100 rounded-lg mb-4 flex items-center justify-center">
                                                    <div className="w-3/4 h-3/4 bg-white border border-gray-200 rounded"></div>
                                                </div>
                                                <div className="flex items-center">
                                                    <div className={`w-4 h-4 rounded-full mr-2 flex items-center justify-center ${!isDarkMode ? 'bg-blue-500' : 'border border-gray-300 dark:border-gray-600'}`}>
                                                        {!isDarkMode && <Check className="w-3 h-3 text-white" />}
                                                    </div>
                                                    <span className="text-gray-800 dark:text-gray-200">Light mode</span>
                                                </div>
                                            </div>

                                            <div
                                                className={`border rounded-lg p-4 cursor-pointer transition-all flex flex-col items-center 
                                            ${isDarkMode ? 'border-blue-500 ring-2 ring-blue-500' : 'border-gray-200 dark:border-gray-700'}`}
                                                onClick={() => setIsDarkMode(true)}
                                            >
                                                <div className="w-full h-32 bg-gray-800 rounded-lg mb-4 flex items-center justify-center">
                                                    <div className="w-3/4 h-3/4 bg-gray-700 border border-gray-600 rounded"></div>
                                                </div>
                                                <div className="flex items-center">
                                                    <div className={`w-4 h-4 rounded-full mr-2 flex items-center justify-center ${isDarkMode ? 'bg-blue-500' : 'border border-gray-300 dark:border-gray-600'}`}>
                                                        {isDarkMode && <Check className="w-3 h-3 text-white" />}
                                                    </div>
                                                    <span className="text-gray-800 dark:text-gray-200">Dark mode</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mb-6">
                                        <h4 className="text-lg font-medium mb-4 text-gray-800 dark:text-gray-100">Font size</h4>
                                        <div className="relative">
                                            <select
                                                value={fontSize}
                                                onChange={(e) => setFontSize(e.target.value)}
                                                className="appearance-none w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 pr-10 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            >
                                                <option value="12px">12 px</option>
                                                <option value="14px">14 px</option>
                                                <option value="16px">16 px</option>
                                                <option value="18px">18 px</option>
                                                <option value="20px">20 px</option>
                                            </select>
                                            <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                                                <ChevronDown className="w-5 h-5 text-gray-500" />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mb-6">
                                        <h4 className="text-lg font-medium mb-4 text-gray-800 dark:text-gray-100">Zoom display</h4>
                                        <div className="relative">
                                            <select
                                                value={zoomLevel}
                                                onChange={(e) => setZoomLevel(e.target.value)}
                                                className="appearance-none w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 pr-10 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            >
                                                <option value="75">75% (compact)</option>
                                                <option value="90">90% (reduced)</option>
                                                <option value="100">100% (normal)</option>
                                                <option value="110">110% (comfortable)</option>
                                                <option value="125">125% (large)</option>
                                            </select>
                                            <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
                                                <ChevronDown className="w-5 h-5 text-gray-500" />
                                            </div>
                                        </div>
                                    </div>

                                    <p className="mt-4 text-sm text-gray-500 dark:text-gray-400 p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                                        Note: Appearance preferences will be saved in a future update.
                                    </p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Footer with action buttons and status messages */}
                    <div className="p-4 border-t border-gray-200 dark:border-gray-700">
                        {/* Error or success message */}
                        {(saveError || uploadError) && (
                            <div className="mb-3 p-2 bg-red-50 text-red-600 rounded-md text-sm">
                                {saveError || uploadError}
                            </div>
                        )}

                        {saveSuccess && (
                            <div className="mb-3 p-2 bg-green-50 text-green-600 rounded-md text-sm flex items-center">
                                <Check className="w-4 h-4 mr-1" />
                                Your settings have been saved successfully!
                            </div>
                        )}

                        <div className="flex justify-end space-x-3">
                            <button
                                onClick={handleClose}
                                className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 disabled:opacity-50"
                                disabled={isSaving || isUploading}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSaveChanges}
                                className={`px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 flex items-center ${
                                    (isSaving || isUploading) ? 'opacity-80 cursor-not-allowed' : ''
                                }`}
                                disabled={isSaving || isUploading}
                            >
                                {isSaving ? (
                                    <>
                                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                        Saving...
                                    </>
                                ) : (
                                    <>
                                        <Save className="w-4 h-4 mr-2" />
                                        Save changes
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SettingsModal;