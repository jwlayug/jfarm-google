import React, { useState, useEffect } from 'react';
import { Users, Shield, Trash2, Plus, Loader2, Check } from 'lucide-react';
import { useFarmData } from '../context/FarmContext';
import { UserFarmAccess } from '../types';
import { getAllUserAccess, grantAccess, revokeAccess } from '../services/permissionService';
import DeleteConfirmationModal from './modals/DeleteConfirmationModal';

const UserManagementPanel: React.FC = () => {
   const { farms } = useFarmData();
   const [users, setUsers] = useState<UserFarmAccess[]>([]);
   const [isLoading, setIsLoading] = useState(true);
   const [isAdding, setIsAdding] = useState(false);

   // Form State
   const [newUserId, setNewUserId] = useState('');
   const [newEmail, setNewEmail] = useState('');
   const [newFarmId, setNewFarmId] = useState('');
   const [newRole, setNewRole] = useState<'admin' | 'viewer' | 'store_owner'>('viewer');

   const [revokeConfirmation, setRevokeConfirmation] = useState<{ isOpen: boolean, authId: string | null }>({
      isOpen: false,
      authId: null
   });

   const fetchUsers = async () => {
      setIsLoading(true);
      try {
         const data = await getAllUserAccess();
         setUsers(data);
      } catch (error) {
         console.error("Failed to fetch users", error);
      } finally {
         setIsLoading(false);
      }
   };

   useEffect(() => {
      fetchUsers();
   }, []);

   const handleAddUser = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!newUserId || !newFarmId) return;

      setIsAdding(true);
      try {
         await grantAccess({
            userId: newUserId,
            email: newEmail,
            farmId: newFarmId,
            role: newRole
         });
         await fetchUsers();
         setNewUserId('');
         setNewEmail('');
         setNewFarmId('');
         setNewRole('viewer');
      } catch (error) {
         alert("Failed to add user access");
      } finally {
         setIsAdding(false);
      }
   };

   const handleRevokeClick = (id: string) => {
      setRevokeConfirmation({ isOpen: true, authId: id });
   };

   const handleConfirmRevoke = async () => {
      if (!revokeConfirmation.authId) return;

      try {
         await revokeAccess(revokeConfirmation.authId);
         setUsers(prev => prev.filter(u => u.id !== revokeConfirmation.authId));
         setRevokeConfirmation({ isOpen: false, authId: null });
      } catch (error) {
         alert("Failed to revoke access");
      }
   };

   return (
      <div className="bg-white rounded-2xl shadow-sm border border-sage-200/70 p-6 animate-in fade-in slide-in-from-bottom-4">
         <div className="flex items-center justify-between mb-5">
            <div>
               <h2 className="text-base font-bold text-sage-900 flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-sage-100 text-sage-700 flex items-center justify-center">
                     <Users size={16} />
                  </span>
                  User Access Management
               </h2>
               <p className="text-xs text-sage-500 mt-1">Control per-farm access roles for team members.</p>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-wider bg-sage-100 text-sage-600 px-2.5 py-1 rounded-full border border-sage-200/80">
               Admin Only
            </span>
         </div>

         {/* Add User Form */}
         <form onSubmit={handleAddUser} className="mb-6 bg-sage-50/60 p-4 rounded-2xl border border-sage-200/70">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-sage-500 mb-3">Grant New Access</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
               <div className="lg:col-span-1">
                  <label className="block text-[11px] font-semibold text-sage-500 mb-1">User UID *</label>
                  <input
                     type="text"
                     required
                     value={newUserId}
                     onChange={e => setNewUserId(e.target.value)}
                     placeholder="Firebase UID"
                     className="w-full px-3 py-2 text-xs bg-white border border-sage-200/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 transition-all"
                  />
               </div>
               <div className="lg:col-span-1">
                  <label className="block text-[11px] font-semibold text-sage-500 mb-1">Email (Optional)</label>
                  <input
                     type="email"
                     value={newEmail}
                     onChange={e => setNewEmail(e.target.value)}
                     placeholder="user@example.com"
                     className="w-full px-3 py-2 text-xs bg-white border border-sage-200/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 transition-all"
                  />
               </div>
               <div className="lg:col-span-1">
                  <label className="block text-[11px] font-semibold text-sage-500 mb-1">Farm Scope *</label>
                  <select
                     required
                     value={newFarmId}
                     onChange={e => setNewFarmId(e.target.value)}
                     className="w-full px-3 py-2 text-xs border border-sage-200/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 bg-white transition-all"
                  >
                     <option value="">Select Farm</option>
                     <option value="ROOT" className="font-bold text-red-600">ROOT (Global Admin)</option>
                     {farms.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
               </div>
               <div className="lg:col-span-1">
                  <label className="block text-[11px] font-semibold text-sage-500 mb-1">Role *</label>
                  <select
                     required
                     value={newRole}
                     onChange={e => setNewRole(e.target.value as any)}
                     className="w-full px-3 py-2 text-xs border border-sage-200/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 bg-white transition-all"
                  >
                     <option value="viewer">Viewer</option>
                     <option value="admin">Admin</option>
                     <option value="store_owner">Store Owner</option>
                  </select>
               </div>
               <div className="lg:col-span-1">
                  <button
                     type="submit"
                     disabled={isAdding}
                     className="w-full bg-sage-700 text-white py-2 rounded-xl text-xs font-semibold hover:bg-sage-800 transition-colors flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
                  >
                     {isAdding ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Grant Access
                  </button>
               </div>
            </div>
         </form>

         {/* User List */}
         {isLoading ? (
            <div className="text-center py-8"><Loader2 size={24} className="animate-spin mx-auto text-sage-400" /></div>
         ) : (
            <div className="overflow-x-auto rounded-xl border border-sage-100">
               <table className="w-full text-left border-collapse">
                  <thead>
                     <tr className="bg-sage-50/60 border-b border-sage-100 text-[11px] font-semibold text-sage-500 uppercase tracking-wider">
                        <th className="px-4 py-3">User</th>
                        <th className="px-4 py-3">Scope</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-sage-50">
                     {users.map(user => (
                        <tr key={user.id} className="hover:bg-sage-50 transition-colors text-sm">
                           <td className="px-4 py-3">
                              <div className="font-medium text-sage-800">{user.email || 'No Email'}</div>
                              <div className="text-[10px] text-sage-400 font-mono">{user.userId}</div>
                           </td>
                           <td className="px-4 py-3">
                              {user.farmId === 'ROOT' ? (
                                 <span className="bg-red-100 text-red-600 px-2 py-0.5 rounded text-xs font-bold">ROOT</span>
                              ) : (
                                 <span>{farms.find(f => f.id === user.farmId)?.name || user.farmId}</span>
                              )}
                           </td>
                           <td className="px-4 py-3">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium border ${user.role === 'admin' ? 'bg-purple-50 text-purple-600 border-purple-100' :
                                 user.role === 'store_owner' ? 'bg-orange-50 text-orange-600 border-orange-100' :
                                    'bg-blue-50 text-blue-600 border-blue-100'
                                 }`}>
                                 {user.role === 'store_owner' ? 'Store Owner' : user.role}
                              </span>
                           </td>
                           <td className="px-4 py-3 text-right">
                              <button
                                 onClick={() => handleRevokeClick(user.id)}
                                 className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                 title="Revoke Access"
                              >
                                 <Trash2 size={16} />
                              </button>
                           </td>
                        </tr>
                     ))}
                     {users.length === 0 && (
                        <tr>
                           <td colSpan={4} className="text-center py-6 text-sage-400">No access records found.</td>
                        </tr>
                     )}
                  </tbody>
               </table>
            </div>
         )}


         <DeleteConfirmationModal
            isOpen={revokeConfirmation.isOpen}
            onClose={() => setRevokeConfirmation({ isOpen: false, authId: null })}
            onConfirm={handleConfirmRevoke}
            title="Revoke Access"
            message="Are you sure you want to revoke this user's access? This action cannot be undone."
         />
      </div>
   );
};

export default UserManagementPanel;