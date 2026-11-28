import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

const TermsOfService = () => {
  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <Card className="w-full">
        <CardHeader className="bg-gray-50 py-6 px-6">
          <CardTitle className="text-3xl font-bold text-gray-800">Terms of Service</CardTitle>
          <p className="text-sm text-gray-500 mt-2">Last Updated: March 2025</p>
        </CardHeader>
        <CardContent className="space-y-6 p-6">
          <section>
            <h2 className="text-xl font-semibold text-gray-700 mb-4">1. Introduction</h2>
            <p className="text-gray-600 leading-relaxed">
              Welcome to ReelzGen! By accessing or using our platform, you agree to comply with and be bound by these Terms of Service.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold text-gray-700 mb-4">2. User Accounts</h2>
            <p className="text-gray-500">
              To access certain features, you may need to create an account. You are responsible for maintaining the confidentiality of your login credentials.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold text-gray-700 mb-4">3. Acceptable Use</h2>
            <ul className="list-disc list-inside text-gray-500 space-y-2">
              <li>You must not misuse our services or engage in unlawful activity.</li>
              <li>Do not upload or share content that is offensive, harmful, or infringes on others' rights.</li>
              <li>We reserve the right to suspend or terminate accounts violating these terms.</li>
            </ul>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold text-gray-700 mb-4">4. Intellectual Property</h2>
            <p className="text-gray-500 leading-relaxed">
              All content, trademarks, and software on ReelzGen are our property or licensed for use. You may not copy, modify, or distribute our materials without permission.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold text-gray-700 mb-4">5. Limitation of Liability</h2>
            <p className="text-gray-500 leading-relaxed">
              We provide our services "as is" and do not guarantee uninterrupted access. ReelzGen is not liable for any damages arising from your use of our platform.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold text-gray-700 mb-4">6. Termination</h2>
            <p className="text-gray-500">
              We reserve the right to terminate or suspend your account at any time if you violate these terms.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold text-gray-700 mb-4">7. Changes to These Terms</h2>
            <p className="text-gray-500">
              We may update these Terms of Service from time to time. Continued use of ReelzGen after changes take effect constitutes acceptance of the new terms.
            </p>
          </section>

          <Separator />

          <section>
            <h2 className="text-xl font-semibold text-gray-700 mb-4">8. Contact Us</h2>
            <p className="text-gray-500">
              If you have any questions, reach out to us at <span className="font-semibold text-blue-600">Info@reelzgen.com</span>.
            </p>
          </section>

          <Separator />

          <p className="text-sm text-gray-500 italic text-center">
            By using ReelzGen, you agree to these Terms of Service.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default TermsOfService;
