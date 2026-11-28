// Example slideshow data structure to pass to the SlideshowComposition component
const sampleSlideshow = {
    // Basic slideshow metadata
    title: "The History of Space Exploration",

    // Avatar video URL (with green screen background)
    avatarUrl: "https://resource2.heygen.ai/video/17c0deed544c436e984bdd1bb0ad2379/1280x720.mp4?response-content-disposition=attachment%3B+filename%2A%3DUTF-8%27%2717c0deed544c436e984bdd1bb0ad2379.mp4",

    // Optional separate audio track (used if avatar has no audio or avatar fails to load)
    audioUrl: "https://cdn.pixabay.com/download/audio/2025/03/19/audio_56ae1dae5f.mp3?filename=gorila-315977.mp3",

    // Array of scenes, each with timing, image, and caption
    scenes: [
        {
            // When this scene starts in seconds (from beginning of video)
            startTime: 0,

            // How long this scene lasts in seconds
            duration: 6,

            // URL to the image for this scene
            imageUrl: "https://images.pexels.com/photos/28783453/pexels-photo-28783453/free-photo-of-young-woman-with-tattoo-sitting-thoughtfully-outdoors.jpeg",

            // Caption text to display during this scene
            caption: "Space exploration began in earnest during the mid-20th century as countries raced to achieve milestones in outer space."
        },
        {
            startTime: 6,
            duration: 5,
            imageUrl: "https://images.pexels.com/photos/28783453/pexels-photo-28783453/free-photo-of-young-woman-with-tattoo-sitting-thoughtfully-outdoors.jpeg",
            caption: "The Soviet Union launched Sputnik 1, the first artificial satellite, in 1957."
        },
        {
            startTime: 11,
            duration: 6,
            imageUrl: "https://images.pexels.com/photos/28783453/pexels-photo-28783453/free-photo-of-young-woman-with-tattoo-sitting-thoughtfully-outdoors.jpeg",
            caption: "In 1961, Yuri Gagarin became the first human to journey into space, completing one orbit around Earth."
        },
        {
            startTime: 17,
            duration: 7,
            imageUrl: "https://images.pexels.com/photos/28783453/pexels-photo-28783453/free-photo-of-young-woman-with-tattoo-sitting-thoughtfully-outdoors.jpeg",
            caption: "The United States achieved the first Moon landing in 1969, when Neil Armstrong and Buzz Aldrin walked on the lunar surface."
        },
        {
            startTime: 24,
            duration: 6,
            imageUrl: "https://images.pexels.com/photos/28783453/pexels-photo-28783453/free-photo-of-young-woman-with-tattoo-sitting-thoughtfully-outdoors.jpeg",
            caption: "Today, international collaboration has led to achievements like the International Space Station and missions to Mars."
        }
    ],

    // Optional additional metadata
    author: "Space History Channel",
    createdAt: "2025-04-08T12:00:00Z",
    tags: ["space", "history", "education"]
};

// Export for use in Remotion composition
export default sampleSlideshow;