'use client'

import {useEffect, useState} from 'react'
import { Dialog } from '@headlessui/react'
import { CheckCircleIcon } from '@heroicons/react/24/outline'

export default function PaymentSuccess() {

    const [open, setOpen] = useState(true)
    //comment

    const PurchaseTracker = () => {
        useEffect(() => {
            // Check if fbq is available to prevent errors
            if (typeof window !== 'undefined' && window.fbq) {
                window.fbq('track', 'Purchase');
            }
        }, []); // Empty dependency array means this runs once on component mount

        return null; // This component doesn't render anything
    };

    return (
        <Dialog open={open} onClose={() => setOpen(false)} className="relative z-10">
            {/* Overlay */}
            <div className="fixed inset-0 bg-green-500/75" aria-hidden="true" />

            <PurchaseTracker />

            {/* Modal Content */}
            <div className="fixed inset-0 flex items-center justify-center p-4">
                <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-lg bg-white p-6 text-left align-middle shadow-xl transition-all">
                    <div className="flex items-center justify-center">
                        <CheckCircleIcon className="h-12 w-12 text-green-600" aria-hidden="true" />
                    </div>
                    <Dialog.Title as="h3" className="mt-4 text-center text-lg font-medium text-gray-900">
                        Payment Successful!
                    </Dialog.Title>
                    <div className="mt-2 text-center text-sm text-gray-500">
                        <p>Thank you for your purchase. Your subscription is now active!</p>
                    </div>
                    <div className="mt-4">
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="w-full rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-green-500"
                        >
                            Go to Dashboard
                        </button>
                    </div>
                </Dialog.Panel>
            </div>
        </Dialog>
    )
}