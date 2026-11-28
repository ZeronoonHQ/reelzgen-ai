'use client'

import { useState } from 'react'
import { Dialog } from '@headlessui/react'
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline'

export default function PaymentFailed() {
    const [open, setOpen] = useState(true)

    return (
        <Dialog open={open} onClose={() => setOpen(false)} className="relative z-10">
            {/* Overlay */}
            <div className="fixed inset-0 bg-gray-500/75" aria-hidden="true" />

            {/* Modal Content */}
            <div className="fixed inset-0 flex items-center justify-center p-4">
                <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-lg bg-white p-6 text-left align-middle shadow-xl transition-all">
                    <div className="flex items-center justify-center">
                        <ExclamationTriangleIcon className="h-12 w-12 text-red-600" aria-hidden="true" />
                    </div>
                    <Dialog.Title as="h3" className="mt-4 text-center text-lg font-medium text-gray-900">
                        Payment Failed
                    </Dialog.Title>
                    <div className="mt-2 text-center text-sm text-gray-500">
                        <p>Oops! Something went wrong with your payment. Please try again or contact support.</p>
                    </div>
                    <div className="mt-4">
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="w-full rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-red-500"
                        >
                            Try Again
                        </button>
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="mt-2 w-full rounded-md bg-gray-300 px-4 py-2 text-sm font-medium text-gray-800 shadow-sm hover:bg-gray-200"
                        >
                            Cancel
                        </button>

                    </div>
                </Dialog.Panel>
            </div>
        </Dialog>
    )
}