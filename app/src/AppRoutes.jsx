import { Routes, Route, Navigate } from 'react-router-dom';
import GenerateNewReel from './pages/GenerateNewReel.jsx'
import Home from './pages/Home.jsx';
import VideoGenerator from './components/VideoGenerator.jsx';
import ResultsPage from './pages/reels.jsx'
import SlideShowResults from './pages/SlideShowResults.jsx'
import Billing from './components/Billing.js'
import Feedback from './components/FeedbackPage.js'
import TrashList from './components/TrashList.js'
import VideoLibrary from './pages/Library.jsx';
import VideoDetails from './pages/VideoDetails.jsx';
import LandingSign from "./pages/Home/LandingSign.jsx";
import PaymentSuccess from "./pages/PaymentSuccess";
import PaymentFailed from "./pages/PaymentFailed";
import MemeMaker from "./pages/meme/meme.jsx";
import MemeEditor from "./pages/meme/memeEditor.jsx";
import PrivacyPolicy from "./pages/policy.jsx";
import Terms from "./pages/terms.jsx";
import SocialAccountsPage from "./pages/SocialAccountsPage.jsx";
import Automation from './pages/Automation.jsx';
import AutomationSetup from './pages/AutomationSetup.jsx';
import ModelGenerator from "@/pages/ModelGenerator.jsx";
import AIModelsLibrary from "./pages/AiModelsLibrary.jsx";
import ModelDetail from "@/pages/ModelDetail.jsx";
import VideoModelPage from "./pages/VideoModelPage.jsx";
import VideosLibraryPage from "./pages/VideosLibraryPage.jsx";
import VideoLibraryPage from "./pages/VideoLibraryPage.jsx";
import CreatorDetailPage from "@/pages/CreatorDetailPage.jsx";
import UGCCreationPage from './pages/UGCCreationPage';
import VideosPage from "./pages/VideosPage.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import NarratedSlideshows from "./pages/NarratedSlideshows.jsx";
import EcommerceNarratedSlideshows from "./pages/EcommerceNarratedSlideshows.jsx";
import StartPage from "./pages/StartPage.jsx";
import ProductActorPage from "@/pages/ProductActorPage.jsx";
import { VideoEditor } from "./pages/VideoEditor/VideoEditor";
import ActorSelection from "./pages/Actors/ActorSelection.jsx";
import CustomScriptPage from './pages/Actors/CustomScriptPage';
import UserVideos from './pages/Actors/UserVideos';
import ContentCalendar from './pages/Automate/ContentCalendar.jsx';
import BrollVoiceoverPage from './pages/BrollVoiceoverPage';
import PortraitVideoJoinerPage from './pages/VideoJoiner';
import EditorSelectionPage from './pages/EditorSelection';
import BrandAssetsPage from './components/BrandAssetsPage';

const AppRoutes = () => {


    return (

                    <Routes>
                    <Route path='/dashboard' element={<Dashboard />} />
                    <Route path='/gen' element={<SlideShowResults />} />
                    <Route path="/library" element={<VideoLibrary />} />
                    <Route path='/billing' element={<Billing />} />
                    <Route path='/video-details' element={<VideoDetails />} />
                    <Route path='/create' element={<UGCCreationPage />} />
                    <Route path='/video' element={<VideoGenerator />} />
                    <Route path="/results" element={<ResultsPage />} />
                    <Route path="/gen" element={<SlideShowResults />} />
                    <Route path="/feedback" element={<Feedback />} />
                    <Route path="/trash" element={<TrashList />} />
                    <Route path="/" element={<LandingSign />} />
                    <Route path="/success" element={<PaymentSuccess />} />
                    <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                    <Route path="/terms-of-service" element={<Terms />} />
                    <Route path="/meme" element={<MemeMaker />} />
                    <Route path="/meme-editor" element={<MemeEditor />} />
                    <Route path="/cancel" element={<PaymentFailed />} />
                    <Route path="/accounts" element={<SocialAccountsPage />} />
                    <Route path="/automate" element={<Automation />} />
                    <Route path="/automation/new" element={<AutomationSetup />} />
                    <Route path="/calendar" element={<ContentCalendar />} />
                    <Route path="/editor" element={<EditorSelectionPage />} />
                    <Route path="/simplevideo" element={<PortraitVideoJoinerPage />} />
                        <Route path="/broll-voiceover" element={<BrollVoiceoverPage />} />
                        {/* Actor routes */}
                        <Route path="/actors" element={<ActorSelection />} />
                        <Route path="/actors/:actorId/customize" element={<CustomScriptPage />} />


                        <Route path="/assets" element={<BrandAssetsPage />} />

                        {/* User videos library */}
                        <Route path="/uservideos" element={<UserVideos />} />

                        <Route path="/slideshows" element={<NarratedSlideshows />} />
                        <Route path="/ecom" element={<EcommerceNarratedSlideshows />} />
                        <Route path="/videos" element={<VideosPage />} />
                        <Route path="/ai-models/generate" element={<ModelGenerator />} />
                        <Route path="/ai-models/:id" element={<ModelDetail />} />
                        <Route path="/ai-models" element={<AIModelsLibrary />} />
                        <Route path="/video-model" element={<VideoModelPage />} />
                        <Route path="/creators-library" element={<VideosLibraryPage />} />
                        <Route path="/joined-library" element={<VideoLibraryPage />} />
                        <Route path="/creators/:creatorId" element={<CreatorDetailPage />} />
                        <Route path="/hold-product" element={<ProductActorPage />} />
                        <Route path="/start" element={<StartPage />} />
                        {/* Redirect authenticated users to Dashboard */}
                        <Route path="*" element={<Navigate to="/" />} />
                        <Route path="ugc" element={<UGCCreationPage />} />
                        <Route path="/advanced-editor" element={<VideoEditor />} />
                        <Route path="/advanced-editor/:videoId" element={<VideoEditor />} />
                    </Routes>
    );
};

export default AppRoutes;