import { v4 as uuidv4 } from 'uuid';
import supabase from '../../../utils/supabase';

/**
 * Uploads a profile image to Supabase Storage
 * @param {File} file - The image file to upload
 * @param {string} userId - The user's ID
 * @returns {Promise<string>} - The public URL of the uploaded image
 */
export async function uploadProfileImage(file: File, userId: string): Promise<string> {
    // Validate file type
    if (!file.type.match(/image\/(jpeg|jpg|png|gif|webp)/i)) {
        throw new Error('Please upload a valid image file (JPEG, PNG, GIF, or WEBP)');
    }

    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
        throw new Error('Image file size must be less than 2MB');
    }

    try {
        // Create a unique file name
        const fileExt = file.name.split('.').pop();
        const fileName = `${uuidv4()}.${fileExt}`;
        const filePath = `profiles/${userId}/${fileName}`;

        // Upload file to Supabase Storage
        const { error: uploadError } = await supabase.storage
            .from('user-uploads') // Replace with your bucket name
            .upload(filePath, file, {
                cacheControl: '3600',
                upsert: true
            });

        if (uploadError) {
            throw uploadError;
        }

        // Get the public URL
        const { data: urlData } = supabase.storage
            .from('user-uploads')
            .getPublicUrl(filePath);

        return urlData.publicUrl;
    } catch (error: any) {
        console.error('Error uploading image:', error.message);
        throw error;
    }
}

/**
 * Enhanced profile image change handler for the SettingsModal
 */
export function useProfileImageUpload(userId: string) {
    const handleProfileImageChange = async (
        e: React.ChangeEvent<HTMLInputElement>,
        setProfileData: React.Dispatch<React.SetStateAction<any>>,
        setIsUploading: React.Dispatch<React.SetStateAction<boolean>>,
        setUploadError: React.Dispatch<React.SetStateAction<string | null>>
) => {
        const file = e.target.files?.[0];
        if (!file) return;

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

    return { handleProfileImageChange };
}

/**
 * Example usage in SettingsModal component:
 *
 * // At the top of your component
 * const [isUploading, setIsUploading] = useState(false);
 * const [uploadError, setUploadError] = useState<string | null>(null);
 * const { data: { user } } = await supabase.auth.getUser();
 * const { handleProfileImageChange } = useProfileImageUpload(user.id);
 *
 * // In your JSX
 * <input
 *   type="file"
 *   accept="image/*"
 *   onChange={(e) => handleProfileImageChange(
 *     e,
 *     setProfileData,
 *     setIsUploading,
 *     setUploadError
 *   )}
 * />
 *
 * {uploadError && <p className="text-red-500">{uploadError}</p>}
 */

/**
 * Delete a user's profile image from storage
 * @param {string} imageUrl - The URL of the image to delete
 * @param {string} userId - The user's ID
 */
export async function deleteProfileImage(imageUrl: string, userId: string): Promise<void> {
    try {
        // Extract the file path from the URL
        const urlParts = imageUrl.split('/');
        const fileName = urlParts[urlParts.length - 1];
        const filePath = `profiles/${userId}/${fileName}`;

        // Delete the file from storage
        const { error } = await supabase.storage
            .from('user-uploads')
            .remove([filePath]);

        if (error) {
            throw error;
        }
    } catch (error: any) {
        console.error('Error deleting profile image:', error.message);
        throw error;
    }
}

/**
 * Update a user's profile image in the database
 * @param {string} userId - The user's ID
 * @param {string} imageUrl - The URL of the uploaded image
 */
export async function updateProfileImageInDB(userId: string, imageUrl: string): Promise<void> {
    try {
        const { error } = await supabase
            .from('users')
            .update({ profile_image: imageUrl })
            .eq('id', userId);

        if (error) {
            throw error;
        }
    } catch (error: any) {
        console.error('Error updating profile image in database:', error.message);
        throw error;
    }
}

/**
 * Complete workflow for changing a profile image
 * @param {File} file - The image file to upload
 * @param {string} userId - The user's ID
 * @param {string} currentImageUrl - The current image URL (for cleanup)
 */
export async function changeProfileImage(
    file: File,
    userId: string,
    currentImageUrl: string | null
): Promise<string> {
    try {
        // 1. Upload the new image
        const newImageUrl = await uploadProfileImage(file, userId);

        // 2. Update the user's profile in the database
        await updateProfileImageInDB(userId, newImageUrl);

        // 3. Delete the old image if it exists and isn't a default image
        if (currentImageUrl && !currentImageUrl.includes('freepik.com')) {
            await deleteProfileImage(currentImageUrl, userId);
        }

        return newImageUrl;
    } catch (error) {
        console.error('Error in profile image change workflow:', error);
        throw error;
    }
}