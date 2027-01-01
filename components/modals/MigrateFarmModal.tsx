import React, { useState } from 'react';
import { X, Copy, Loader2, AlertTriangle, CheckSquare, Square } from 'lucide-react';
import { useFarmData } from '../../context/FarmContext';
import { writeBatch, doc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { addFarm } from '../../services/farmService';
import { logAuditEvent } from '../../services/auditService';

interface MigrateFarmModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const MigrateFarmModal: React.FC<MigrateFarmModalProps> = ({ isOpen, onClose }) => {
    const {
        createFarm,
        lands, destinations, loans, employees, groups, plates, ticketOwners, drivers
    } = useFarmData();

    const [newFarmName, setNewFarmName] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Selection State
    const [selectedItems, setSelectedItems] = useState({
        lands: false,
        destinations: false,
        loans: false,
        employees: false,
        groups: false,
        plates: false,
        ticketOwners: false,
        drivers: false
    });

    const handleCheckboxChange = (key: keyof typeof selectedItems) => {
        setSelectedItems(prev => {
            const newState = { ...prev, [key]: !prev[key] };


            // Auto-select Employees if Drivers are selected
            if (key === 'drivers' && newState.drivers) {
                newState.employees = true;
            }

            return newState;
        });
    };

    const handleMigrate = async () => {
        if (!newFarmName.trim()) {
            setError("Please enter a name for the new farm.");
            return;
        }

        setIsLoading(true);
        setError(null);

        try {
            // 1. Create New Farm
            // Note: createFarm in context also sets it as active, but it's async state update.
            // We might need to manually handle the batch migration using the returned ID if possible, 
            // but createFarm returns void in the interface. 
            // Let's modify the assumption: we need the ID. 
            // Actually, we can generate an ID if we used a custom service, but here we use context.
            // Let's assume createFarm switches context. Wait! 
            // The context `createFarm` puts the new farm in the list and sets active. 
            // BUT, switching active farm clears the "current" data (lands, etc.) from context state!
            // WE MUST CAPTURE CURRENT DATA *BEFORE* CALLING createFarm.

            const dataToMigrate = {
                lands: selectedItems.lands ? [...lands] : [],
                destinations: selectedItems.destinations ? [...destinations] : [],
                loans: selectedItems.loans ? [...loans] : [],
                employees: selectedItems.employees ? [...employees] : [],
                groups: selectedItems.groups ? [...groups] : [],
                plates: selectedItems.plates ? [...plates] : [],
                ticketOwners: selectedItems.ticketOwners ? [...ticketOwners] : [],
                drivers: selectedItems.drivers ? [...drivers] : []
            };

            // Hack: access internal `addFarm` return value if possible, or just duplicate logic here?
            // The safest way without modifying Context signature deeply is to manually create the farm document first here,
            // THEN call createFarm (which might fail if duplicate?) or just direct Firestore write.
            // Let's use direct Firestore to create the farm so we get the ID, then we can switch to it.
            // actually, better to just use `createFarm` but since we captured dataToMigrate, we are safe.
            // Wait, we need the NEW FARM ID to write the batch.
            // We can't easily get it from `createFarm` as currently typed (returns Promise<void> in interface, though implementation might differ).
            // Let's look at `createFarm` in context... it calls `addFarm` service which returns the new farm object.
            // But context implementation wrapper returns Promise<void>.
            // I will use the `addFarm` service directly here to get the ID.

            // 2. Call service directly to get ID
            const newFarm = await addFarm(newFarmName);
            const newFarmId = newFarm.id;

            // 3. Perform Batch Write to New Farm
            const batch = writeBatch(db);

            // Helper to add to batch
            const addToBatch = (collectionName: string, items: any[]) => {
                items.forEach(item => {
                    const { id, ...data } = item;
                    // Keep the SAME ID to preserve references
                    const ref = doc(db, 'farms', newFarmId, collectionName, id);
                    batch.set(ref, data);
                });
            };

            if (selectedItems.lands) addToBatch('lands', dataToMigrate.lands);
            if (selectedItems.destinations) addToBatch('destinations', dataToMigrate.destinations);
            if (selectedItems.loans) addToBatch('loans', dataToMigrate.loans); // Loans depend on Employees
            if (selectedItems.employees) addToBatch('employees', dataToMigrate.employees);
            if (selectedItems.groups) addToBatch('groups', dataToMigrate.groups); // Groups depend on Employees
            if (selectedItems.plates) addToBatch('plates', dataToMigrate.plates);
            if (selectedItems.ticketOwners) addToBatch('ticketOwners', dataToMigrate.ticketOwners);
            if (selectedItems.drivers) addToBatch('drivers', dataToMigrate.drivers); // Drivers depend on Employees

            await batch.commit();

            void logAuditEvent({
                action: 'migrate',
                collection: 'farms',
                entity: 'Migration',
                recordId: newFarmId,
                summary: `Migrated season data to new farm "${newFarmName}"`,
                farmId: newFarmId,
                metadata: { selectedItems },
            });

            // 4. Show Success State
            setIsSuccess(true);
            setIsLoading(false);

        } catch (err: any) {
            console.error(err);
            setError("Failed to create farm or migrate data: " + err.message);
            setIsLoading(false);
        }
    };



    if (!isOpen) return null;

    if (isSuccess) {
        return (
            <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-200 text-center p-8">
                    <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                        <CheckSquare size={32} />
                    </div>
                    <h2 className="text-xl font-bold text-sage-800 mb-2">Success!</h2>
                    <p className="text-sage-600 mb-6">
                        Farm <span className="font-bold text-sage-800">"{newFarmName}"</span> has been created with all selected data.
                    </p>
                    <button
                        onClick={() => window.location.reload()}
                        className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold shadow-lg transition-transform active:scale-95 flex items-center justify-center gap-2"
                    >
                        Close
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="bg-sage-600 px-6 py-4 flex justify-between items-center">
                    <h2 className="text-white font-bold text-lg flex items-center gap-2">
                        <Copy size={20} />
                        Create Next Season Farm
                    </h2>
                    <button onClick={onClose} className="text-sage-200 hover:text-white transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <div className="p-6">
                    {/* New Farm Name */}
                    <div className="mb-6">
                        <label className="block text-sm font-medium text-sage-700 mb-1">New Farm Name</label>
                        <input
                            type="text"
                            value={newFarmName}
                            onChange={(e) => setNewFarmName(e.target.value)}
                            placeholder="e.g. My Farm 2026-2027"
                            className="w-full px-3 py-2 border border-sage-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sage-400 focus:border-transparent transition-all"
                        />
                    </div>

                    {/* Data Selection */}
                    <div className="mb-6">
                        <div className="flex items-center gap-2 mb-3">
                            <span className="text-sm font-bold text-sage-800">Select Data to Migrate</span>
                            <span className="text-xs text-sage-500 bg-sage-100 px-2 py-0.5 rounded-full">Optional</span>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            {/* Lands */}
                            <label className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-all ${selectedItems.lands ? 'border-sage-500 bg-sage-50' : 'border-sage-100 hover:border-sage-300'}`}>
                                <input type="checkbox" className="hidden" checked={selectedItems.lands} onChange={() => handleCheckboxChange('lands')} />
                                {selectedItems.lands ? <CheckSquare size={18} className="text-sage-600" /> : <Square size={18} className="text-sage-300" />}
                                <span className="text-sm text-sage-700">Lands ({lands.length})</span>
                            </label>

                            {/* Destinations */}
                            <label className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-all ${selectedItems.destinations ? 'border-sage-500 bg-sage-50' : 'border-sage-100 hover:border-sage-300'}`}>
                                <input type="checkbox" className="hidden" checked={selectedItems.destinations} onChange={() => handleCheckboxChange('destinations')} />
                                {selectedItems.destinations ? <CheckSquare size={18} className="text-sage-600" /> : <Square size={18} className="text-sage-300" />}
                                <span className="text-sm text-sage-700">Destinations ({destinations.length})</span>
                            </label>

                            {/* Loans */}
                            <label className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-all ${selectedItems.loans ? 'border-sage-500 bg-sage-50' : 'border-sage-100 hover:border-sage-300'}`}>
                                <input type="checkbox" className="hidden" checked={selectedItems.loans} onChange={() => handleCheckboxChange('loans')} />
                                {selectedItems.loans ? <CheckSquare size={18} className="text-sage-600" /> : <Square size={18} className="text-sage-300" />}
                                <span className="text-sm text-sage-700">Loans ({loans.length})</span>
                            </label>

                            {/* Employees */}
                            <label className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-all ${selectedItems.employees ? 'border-sage-500 bg-sage-50' : 'border-sage-100 hover:border-sage-300'}`}>
                                <input type="checkbox" className="hidden" checked={selectedItems.employees} onChange={() => handleCheckboxChange('employees')} />
                                {selectedItems.employees ? <CheckSquare size={18} className="text-sage-600" /> : <Square size={18} className="text-sage-300" />}
                                <span className="text-sm text-sage-700">Employees ({employees.length})</span>
                            </label>

                            {/* Groups */}
                            <label className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-all ${selectedItems.groups ? 'border-sage-500 bg-sage-50' : 'border-sage-100 hover:border-sage-300'}`}>
                                <input type="checkbox" className="hidden" checked={selectedItems.groups} onChange={() => handleCheckboxChange('groups')} />
                                {selectedItems.groups ? <CheckSquare size={18} className="text-sage-600" /> : <Square size={18} className="text-sage-300" />}
                                <span className="text-sm text-sage-700">Groups ({groups.length})</span>
                            </label>

                            {/* Drivers */}
                            <label className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-all ${selectedItems.drivers ? 'border-sage-500 bg-sage-50' : 'border-sage-100 hover:border-sage-300'}`}>
                                <input type="checkbox" className="hidden" checked={selectedItems.drivers} onChange={() => handleCheckboxChange('drivers')} />
                                {selectedItems.drivers ? <CheckSquare size={18} className="text-sage-600" /> : <Square size={18} className="text-sage-300" />}
                                <span className="text-sm text-sage-700">Drivers ({drivers.length})</span>
                            </label>

                            {/* Plates */}
                            <label className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-all ${selectedItems.plates ? 'border-sage-500 bg-sage-50' : 'border-sage-100 hover:border-sage-300'}`}>
                                <input type="checkbox" className="hidden" checked={selectedItems.plates} onChange={() => handleCheckboxChange('plates')} />
                                {selectedItems.plates ? <CheckSquare size={18} className="text-sage-600" /> : <Square size={18} className="text-sage-300" />}
                                <span className="text-sm text-sage-700">Plates ({plates.length})</span>
                            </label>

                            {/* Ticket Owners */}
                            <label className={`flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-all ${selectedItems.ticketOwners ? 'border-sage-500 bg-sage-50' : 'border-sage-100 hover:border-sage-300'}`}>
                                <input type="checkbox" className="hidden" checked={selectedItems.ticketOwners} onChange={() => handleCheckboxChange('ticketOwners')} />
                                {selectedItems.ticketOwners ? <CheckSquare size={18} className="text-sage-600" /> : <Square size={18} className="text-sage-300" />}
                                <span className="text-sm text-sage-700">Ticket Owners ({ticketOwners.length})</span>
                            </label>
                        </div>
                    </div>

                    {error && (
                        <div className="mb-4 bg-red-50 p-3 rounded-lg flex items-center gap-2 text-red-600 text-sm">
                            <AlertTriangle size={16} />
                            {error}
                        </div>
                    )}

                    <div className="flex justify-end gap-3">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 text-sage-600 font-medium hover:bg-sage-50 rounded-lg transition-colors"
                            disabled={isLoading}
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleMigrate}
                            disabled={isLoading}
                            className="bg-sage-600 hover:bg-sage-700 text-white px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50"
                        >
                            {isLoading ? <Loader2 size={18} className="animate-spin" /> : <><Copy size={18} /> Create & Migrate</>}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MigrateFarmModal;
