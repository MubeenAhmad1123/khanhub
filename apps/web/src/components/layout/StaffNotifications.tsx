'use client';

import React, { useState, useEffect } from 'react';
import { Bell, X, Calendar, Target, Info, Check } from 'lucide-react';
import { 
  collection, query, where, orderBy, limit, 
  onSnapshot, doc, updateDoc, writeBatch, getDocs,
  Timestamp 
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { cn, formatDateDMY } from '@/lib/utils';
import { toast } from 'react-hot-toast';

interface Notification {
  id: string;
  title: string;
  body: string;
  type: 'meeting' | 'task' | 'info';
  isRead: boolean;
  createdAt: any;
  dept?: string;
}

interface StaffNotificationsProps {
  uid: string;
  dept: string;
}

export default function StaffNotifications({ uid, dept }: StaffNotificationsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const glassStyle = "bg-white border-2 border-[#D4A017]/50 shadow-2xl";

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (!uid) return;

    const q = query(
      collection(db, 'staff_notifications'),
      where('recipientId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      })) as Notification[];
      
      setNotifications(docs);
      setUnreadCount(docs.filter(n => !n.isRead).length);
    }, (error) => {
      console.error("Notifications subscription error:", error);
    });

    return () => unsubscribe();
  }, [uid]);

  const markAsRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'staff_notifications', id), { isRead: true });
    } catch (error) {
      console.error("Error marking notification as read:", error);
    }
  };

  const markAllRead = async () => {
    try {
      const unread = notifications.filter(n => !n.isRead);
      if (unread.length === 0) return;

      const batch = writeBatch(db);
      unread.forEach(n => {
        batch.update(doc(db, 'staff_notifications', n.id), { isRead: true });
      });
      await batch.commit();
      toast.success('All marked as read');
    } catch (error) {
      console.error("Error marking all as read:", error);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'meeting': return <Calendar className="text-[#8A6508]" size={16} />;
      case 'task': return <Target className="text-[#0B0B0B]" size={16} />;
      default: return <Info className="text-neutral-500" size={16} />;
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "p-2.5 sm:p-3 rounded-2xl transition-all active:scale-95 relative cursor-pointer border",
          isOpen ? "bg-[#D4A017] border-[#D4A017] text-[#0B0B0B] shadow-lg" : "bg-white/10 border-white/15 text-white hover:bg-white/20 hover:border-[#D4A017]/60"
        )}
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#D32F2F] text-white text-[10px] font-black rounded-full flex items-center justify-center border-2 border-[#0B0B0B]">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div 
            className="fixed inset-0 z-40 bg-black/25" 
            onClick={() => setIsOpen(false)} 
          />
          <div
            role="dialog"
            aria-label="Notifications"
            className={cn(
              "fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-16 sm:top-auto sm:mt-4 sm:w-[380px] rounded-[2rem] z-50 overflow-hidden animate-in fade-in slide-in-from-top-4 duration-300",
              glassStyle
            )}
          >
            <div className="p-5 sm:p-6 bg-[#0B0B0B] border-b border-white/10 flex items-center justify-between text-white">
              <div>
                <h3 className="text-base sm:text-lg font-black text-white">Notifications</h3>
                <p className="text-[10px] font-black uppercase tracking-widest text-[#D4A017] mt-1">Updates • {unreadCount} Unread</p>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button 
                    type="button"
                    onClick={markAllRead}
                    className="p-2 rounded-xl bg-[#D4A017] text-[#0B0B0B] hover:bg-[#B88912] transition-colors cursor-pointer"
                    title="Mark all as read"
                    aria-label="Mark all notifications as read"
                  >
                    <Check size={16} />
                  </button>
                )}
                <button 
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-2 rounded-xl bg-white/10 text-neutral-300 hover:bg-white/20 hover:text-white transition-colors cursor-pointer"
                  aria-label="Close notifications"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="max-h-[420px] overflow-y-auto no-scrollbar bg-white">
              {notifications.length > 0 ? (
                <div className="divide-y divide-neutral-100">
                  {notifications.map((notif) => (
                    <div 
                      key={notif.id}
                      onClick={() => !notif.isRead && markAsRead(notif.id)}
                      className={cn(
                        "p-4 sm:p-5 flex gap-4 transition-colors cursor-pointer group",
                        !notif.isRead ? "bg-[#FBF6E6]" : "hover:bg-neutral-50"
                      )}
                    >
                      <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border",
                        !notif.isRead ? "bg-white border-[#D4A017]/50" : "bg-neutral-100 border-neutral-200"
                      )}>
                        {getIcon(notif.type)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className={cn(
                            "text-sm font-black truncate",
                            !notif.isRead ? "text-[#0B0B0B]" : "text-neutral-600"
                          )}>
                            {notif.title}
                          </h4>
                          <span className="text-[9px] font-bold text-neutral-500 whitespace-nowrap">
                            {notif.createdAt?.toDate ? formatDateDMY(notif.createdAt.toDate()) : 'Recently'}
                          </span>
                        </div>
                        <p className={cn(
                          "text-xs mt-1 leading-relaxed line-clamp-2",
                          !notif.isRead ? "text-neutral-700" : "text-neutral-500"
                        )}>
                          {notif.body}
                        </p>
                      </div>
                      {!notif.isRead && (
                        <div className="w-2 h-2 rounded-full bg-[#D4A017] mt-2 shrink-0" />
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-16 text-center text-neutral-500">
                  <Bell size={36} className="mx-auto mb-3 text-neutral-400" />
                  <p className="text-xs font-black uppercase tracking-[0.2em]">All Caught Up!</p>
                </div>
              )}
            </div>
            
            <div className="p-3 bg-[#F7F7F5] border-t border-neutral-200">
               <p className="text-[9px] font-black text-center text-neutral-500 uppercase tracking-widest">End of Notifications</p>
            </div>
          </div>
        </>
      )}

      <style jsx>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
}
