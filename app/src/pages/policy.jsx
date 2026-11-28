import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

const PrivacyPolicy = () => {
  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Card className="w-full">
        <CardHeader className="bg-gray-50 py-6 px-6">
          <CardTitle className="text-3xl font-bold text-gray-800">Privacy Policy</CardTitle>
          <p className="text-sm text-gray-500 mt-2">Last Updated: March 2025</p>
        </CardHeader>
        <CardContent className="space-y-6 p-6">
          <section>
            <h2 className="text-xl font-semibold text-gray-700 mb-4">1. Introduction</h2>
            <p className="text-gray-600 leading-relaxed">
              Welcome to ReelzGen! Your privacy is important to us. This Privacy Policy explains how we collect, use, and protect your information when you use our platform.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold text-gray-700 mb-4">2. Information We Collect</h2>
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-medium text-gray-600 mb-2">(a) Personal Information</h3>
                <p className="text-gray-500">When you sign up, we may collect your name, email, and social media account details.</p>
              </div>
              <div>
                <h3 className="text-lg font-medium text-gray-600 mb-2">(b) Content Data</h3>
                <p className="text-gray-500">We collect content you upload (images, videos, captions) to schedule and post on your behalf.</p>
              </div>
              <div>
                <h3 className="text-lg font-medium text-gray-600 mb-2">(c) Usage Data</h3>
                <p className="text-gray-500">We track how you interact with ReelzGen for analytics and improvements.</p>
              </div>
            </div>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold text-gray-700 mb-4">3. How We Use Your Information</h2>
            <ul className="list-disc list-inside text-gray-500 space-y-2">
              <li>To schedule and publish content to social media.</li>
              <li>To improve user experience through analytics.</li>
              <li>To send updates and notifications about your posts.</li>
            </ul>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold text-gray-700 mb-4">4. Third-Party Services</h2>
            <p className="text-gray-500 leading-relaxed">
              ReelzGen integrates with third-party services such as Pinterest, Instagram, Twitter, and YouTube for content publishing. We only access necessary data to provide our services.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold text-gray-700 mb-4">5. Data Security</h2>
            <p className="text-gray-500 leading-relaxed">
              We use encryption and secure authentication to protect your data. You can revoke access to social media integrations at any time.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold text-gray-700 mb-4">6. Your Rights</h2>
            <p className="text-gray-500">You can request to delete your data or revoke API access via your account settings.</p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold text-gray-700 mb-4">7. Contact Us</h2>
            <p className="text-gray-500">
              If you have any questions, reach out to us at <span className="font-semibold text-blue-600">Info@reelzgen.com</span>.
            </p>
          </section>

          <Separator />

          <p className="text-sm text-gray-500 italic text-center">
            By using ReelzGen, you agree to this Privacy Policy.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default PrivacyPolicy;