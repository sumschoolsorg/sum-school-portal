'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, Column } from '@/components/ui/DataTable';
import {
  Inbox,
  Mail,
  MessageSquare,
  Phone,
  CheckCircle2,
  XCircle,
  Download,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { contactMessageRepository, enquiryRepository } from '@/lib/repositories';
import { ContactMessage, Enquiry } from '@/types';

const sanitizeCSVCell = (val: unknown): string => {
  const s = String(val ?? '').replace(/"/g, '""');
  if (/^[=+\-@\t\r]/.test(s)) {
    return `"'${s}"`;
  }
  return `"${s}"`;
};

function downloadCSVFile(filename: string, headers: string[], rows: string[][]) {
  const csvContent =
    'data:text/csv;charset=utf-8,' +
    [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const link = document.createElement('a');
  link.setAttribute('href', encodeURI(csvContent));
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function EnquiriesAdminPage() {
  const [activeSection, setActiveSection] = useState<'admissions' | 'messages'>('admissions');
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEnquiry, setSelectedEnquiry] = useState<Enquiry | null>(null);
  const [selectedMessage, setSelectedMessage] = useState<ContactMessage | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'enquiry' | 'message'; id: string } | null>(null);
  const [filterStatus, setFilterStatus] = useState('all');
  const [messageFilterStatus, setMessageFilterStatus] = useState('all');
  const [editNotes, setEditNotes] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [enquiryData, messageData] = await Promise.all([
        enquiryRepository.getAll(),
        contactMessageRepository.getAll(),
      ]);
      setEnquiries(enquiryData || []);
      setMessages(messageData || []);
    } catch (err) {
      console.error('Failed to load enquiries and messages:', err);
      toast.error('Failed to load admission applications and messages');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    Promise.all([enquiryRepository.getAll(), contactMessageRepository.getAll()])
      .then(([enquiryData, messageData]) => {
        if (isMounted) {
          setEnquiries(enquiryData || []);
          setMessages(messageData || []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.error('Failed to load enquiries:', err);
          setEnquiries([]);
          setMessages([]);
          setLoading(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const { type, id: targetId } = deleteTarget;
    setDeleteTarget(null);

    if (type === 'enquiry') {
      try {
        setEnquiries((prev) => prev.filter((e) => e.id !== targetId));
        if (selectedEnquiry?.id === targetId) setSelectedEnquiry(null);
        await enquiryRepository.delete(targetId);
        toast.success('Admission enquiry deleted permanently.');
      } catch (err) {
        console.error('Delete failed:', err);
        toast.error('Failed to delete enquiry. Rolling back.');
        loadAll();
      }
      return;
    }

    try {
      setMessages((prev) => prev.filter((m) => m.id !== targetId));
      if (selectedMessage?.id === targetId) setSelectedMessage(null);
      await contactMessageRepository.delete(targetId);
      toast.success('Contact message deleted permanently.');
    } catch (err) {
      console.error('Message delete failed:', err);
      toast.error('Failed to delete contact message. Rolling back.');
      loadAll();
    }
  };

  const handleUpdateMessageStatus = async (id: string, newStatus: ContactMessage['status']) => {
    try {
      await contactMessageRepository.update(id, { status: newStatus });
      setMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, status: newStatus } : m))
      );
      if (selectedMessage?.id === id) {
        setSelectedMessage({ ...selectedMessage, status: newStatus });
      }
      toast.success(`Message marked as ${newStatus.toUpperCase()}`);
    } catch (err) {
      console.error('Failed to update message status:', err);
      toast.error('Could not update message status');
    }
  };

  const handleUpdateStatus = async (id: string, newStatus: Enquiry['status'], defaultNote?: string) => {
    try {
      const target = enquiries.find((e) => e.id === id);
      const updatedNotes = defaultNote || (selectedEnquiry && selectedEnquiry.id === id ? editNotes : target?.notes || '');

      await enquiryRepository.update(id, {
        status: newStatus,
        notes: updatedNotes,
      });

      setEnquiries((prev) =>
        prev.map((e) =>
          e.id === id ? { ...e, status: newStatus, notes: updatedNotes } : e
        )
      );

      if (selectedEnquiry && selectedEnquiry.id === id) {
        setSelectedEnquiry({ ...selectedEnquiry, status: newStatus, notes: updatedNotes });
      }

      toast.success(`Application marked as ${newStatus.toUpperCase()}`);
    } catch (err) {
      console.error('Failed to update status:', err);
      toast.error('Could not update status');
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedEnquiry?.id) return;
    try {
      await enquiryRepository.update(selectedEnquiry.id, {
        notes: editNotes,
      });
      setEnquiries((prev) =>
        prev.map((e) => (e.id === selectedEnquiry.id ? { ...e, notes: editNotes } : e))
      );
      setSelectedEnquiry({ ...selectedEnquiry, notes: editNotes });
      toast.success('Admin notes saved.');
    } catch (err) {
      console.error('Failed to save notes:', err);
      toast.error('Failed to save notes');
    }
  };

  const handleExportCSV = () => {
    if (activeSection === 'messages') {
      if (messages.length === 0) {
        toast.error('No contact messages to export');
        return;
      }
      const headers = ['Sender Name', 'Phone', 'Email', 'Subject', 'Status', 'Message'];
      const rows = messages.map((m) => [
        sanitizeCSVCell(m.name),
        sanitizeCSVCell(m.phone),
        sanitizeCSVCell(m.email),
        sanitizeCSVCell(m.subject),
        sanitizeCSVCell(m.status),
        sanitizeCSVCell(m.message),
      ]);
      downloadCSVFile(
        `SUM_School_Contact_Messages_${new Date().toISOString().split('T')[0]}.csv`,
        headers,
        rows
      );
      toast.success('Exported contact messages to CSV file.');
      return;
    }

    if (enquiries.length === 0) {
      toast.error('No admission records to export');
      return;
    }

    const headers = [
      'Application Number',
      'Student Name',
      'DOB',
      'Gender',
      'Class Applying For',
      'Parent Name',
      'Phone',
      'Email',
      'Residential Address',
      'Previous School',
      'Status',
      'Application Date',
      'Message / Remarks',
      'Admin Notes',
    ];

    const rows = enquiries.map((e) => [
      sanitizeCSVCell(e.applicationNumber),
      sanitizeCSVCell(e.studentName),
      sanitizeCSVCell(e.dob),
      sanitizeCSVCell(e.gender),
      sanitizeCSVCell(e.classApplyingFor),
      sanitizeCSVCell(e.parentName),
      sanitizeCSVCell(e.phone),
      sanitizeCSVCell(e.email),
      sanitizeCSVCell(e.address),
      sanitizeCSVCell(e.previousSchool),
      sanitizeCSVCell(e.status),
      sanitizeCSVCell(e.applicationDate),
      sanitizeCSVCell(e.message),
      sanitizeCSVCell(e.notes),
    ]);

    downloadCSVFile(
      `SUM_School_Admission_Applications_${new Date().toISOString().split('T')[0]}.csv`,
      headers,
      rows
    );
    toast.success('Exported applications to CSV file.');
  };

  const filteredEnquiries =
    filterStatus === 'all'
      ? enquiries
      : enquiries.filter((e) => e.status === filterStatus);

  const filteredMessages =
    messageFilterStatus === 'all'
      ? messages
      : messages.filter((m) => m.status === messageFilterStatus);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <Badge variant="success">APPROVED</Badge>;
      case 'new':
        return <Badge variant="accent">NEW</Badge>;
      case 'contacted':
        return <Badge variant="info">CONTACTED</Badge>;
      case 'follow-up':
        return <Badge variant="warning">FOLLOW-UP</Badge>;
      case 'rejected':
        return <Badge variant="danger">REJECTED</Badge>;
      case 'resolved':
        return <Badge variant="neutral">RESOLVED</Badge>;
      case 'read':
        return <Badge variant="info">READ</Badge>;
      case 'replied':
        return <Badge variant="success">REPLIED</Badge>;
      case 'pending':
        return <Badge variant="warning">PENDING</Badge>;
      default:
        return <Badge variant="neutral">{status.toUpperCase()}</Badge>;
    }
  };

  const columns: Column<Enquiry>[] = [
    {
      header: 'App No',
      cell: (item) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800">
          {item.applicationNumber || 'NEW'}
        </span>
      ),
    },
    {
      header: 'Student & Parent',
      cell: (item) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <span>{item.studentName}</span>
            {item.gender && (
              <span className="text-[10px] uppercase font-semibold text-slate-400">
                ({item.gender})
              </span>
            )}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Parent: {item.parentName}
          </div>
        </div>
      ),
    },
    {
      header: 'Class',
      cell: (item) => (
        <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
          {item.classApplyingFor}
        </span>
      ),
    },
    {
      header: 'Phone / Contact',
      cell: (item) => (
        <div>
          <a
            href={`tel:${item.phone}`}
            className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-600 flex items-center gap-1"
          >
            <Phone className="w-3 h-3 text-slate-400" />
            <span>{item.phone}</span>
          </a>
          {item.email && (
            <div className="text-[11px] text-slate-400 truncate max-w-[140px]">
              {item.email}
            </div>
          )}
        </div>
      ),
    },
    {
      header: 'Date',
      cell: (item) => (
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {item.applicationDate || 'Recent'}
        </span>
      ),
    },
    {
      header: 'Status',
      cell: (item) => getStatusBadge(item.status),
    },
    {
      header: 'Actions',
      cell: (item) => (
        <div className="flex items-center gap-1.5">
          <Button
            onClick={() => {
              setSelectedEnquiry(item);
              setEditNotes(item.notes || '');
            }}
            variant="secondary"
            size="sm"
          >
            Review
          </Button>
          {item.status !== 'approved' && (
            <button
              onClick={() =>
                handleUpdateStatus(item.id!, 'approved', 'Direct admission verified and approved by School Headmaster.')
              }
              title="Quick Approve"
              className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 transition cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
            </button>
          )}
          {item.status !== 'rejected' && (
            <button
              onClick={() => handleUpdateStatus(item.id!, 'rejected', 'Application declined due to seat limits.')}
              title="Quick Decline"
              className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300 transition cursor-pointer"
            >
              <XCircle className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => setDeleteTarget({ type: 'enquiry', id: item.id! })}
            title="Delete Application"
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-red-50 text-slate-500 hover:text-red-600 dark:bg-slate-800 dark:hover:bg-red-950/40 dark:text-slate-400 dark:hover:text-red-400 transition cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const messageColumns: Column<ContactMessage>[] = [
    {
      header: 'Sender & Subject',
      cell: (item) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">{item.name}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {item.subject || 'General Inquiry'}
          </div>
        </div>
      ),
    },
    {
      header: 'Contact Info',
      cell: (item) => (
        <div>
          <a
            href={`tel:${item.phone}`}
            className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-600 flex items-center gap-1"
          >
            <Phone className="w-3 h-3 text-slate-400" />
            <span>{item.phone}</span>
          </a>
          {item.email && (
            <div className="text-[11px] text-slate-400 truncate max-w-[160px]">{item.email}</div>
          )}
        </div>
      ),
    },
    {
      header: 'Message',
      cell: (item) => (
        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 max-w-xs">
          {item.message}
        </p>
      ),
    },
    {
      header: 'Status',
      cell: (item) => getStatusBadge(item.status),
    },
    {
      header: 'Actions',
      cell: (item) => (
        <div className="flex items-center gap-1.5">
          <Button
            onClick={() => {
              setSelectedMessage(item);
              if (item.status === 'new' && item.id) {
                handleUpdateMessageStatus(item.id, 'read');
              }
            }}
            variant="secondary"
            size="sm"
          >
            View
          </Button>
          {item.status !== 'replied' && (
            <button
              onClick={() => handleUpdateMessageStatus(item.id!, 'replied')}
              title="Mark Replied"
              className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 transition cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => setDeleteTarget({ type: 'message', id: item.id! })}
            title="Delete Message"
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-red-50 text-slate-500 hover:text-red-600 dark:bg-slate-800 dark:hover:bg-red-950/40 dark:text-slate-400 dark:hover:text-red-400 transition cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold font-heading text-slate-900 dark:text-white flex items-center gap-2">
            <Inbox className="w-6 h-6 text-blue-600" />
            Admission Applications &amp; Enquiries
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Review online student registrations, manage general contact messages, update statuses, and export data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={loadAll}
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
          >
            Refresh
          </Button>
          <Button
            onClick={handleExportCSV}
            variant="secondary"
            size="sm"
            leftIcon={<Download className="w-3.5 h-3.5" />}
          >
            Export to CSV
          </Button>
        </div>
      </div>

      {/* Section Switcher: Admission Applications vs Contact Messages */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          onClick={() => setActiveSection('admissions')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeSection === 'admissions'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
          }`}
        >
          <Inbox className="w-4 h-4" />
          <span>Admission Applications ({enquiries.length})</span>
        </button>
        <button
          onClick={() => setActiveSection('messages')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            activeSection === 'messages'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Contact Messages ({messages.length})</span>
        </button>
      </div>

      {activeSection === 'admissions' ? (
        <>
          {/* Filter Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0">
            {['all', 'new', 'approved', 'contacted', 'follow-up', 'rejected', 'resolved'].map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold capitalize whitespace-nowrap transition cursor-pointer ${
                  filterStatus === st
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {st} ({st === 'all' ? enquiries.length : enquiries.filter((e) => e.status === st).length})
              </button>
            ))}
          </div>

          {/* Table */}
          <DataTable
            data={filteredEnquiries}
            columns={columns}
            searchKey="studentName"
            searchPlaceholder="Search by student name..."
            isLoading={loading}
          />
        </>
      ) : (
        <>
          {/* Contact Messages Filter Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0">
            {['all', 'new', 'read', 'replied'].map((st) => (
              <button
                key={st}
                onClick={() => setMessageFilterStatus(st)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold capitalize whitespace-nowrap transition cursor-pointer ${
                  messageFilterStatus === st
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {st} ({st === 'all' ? messages.length : messages.filter((m) => m.status === st).length})
              </button>
            ))}
          </div>

          <DataTable
            data={filteredMessages}
            columns={messageColumns}
            searchKey="name"
            searchPlaceholder="Search by sender name..."
            isLoading={loading}
          />
        </>
      )}

      {/* Detail Review Modal */}
      {selectedEnquiry && (
        <Modal
          isOpen={!!selectedEnquiry}
          onClose={() => setSelectedEnquiry(null)}
          title={`Application: ${selectedEnquiry.studentName}`}
          description={`Application No: ${selectedEnquiry.applicationNumber || 'N/A'} • Submitted on ${selectedEnquiry.applicationDate || 'Recent'}`}
          size="lg"
        >
          <div className="space-y-6">
            {/* Info Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-sm">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                  Student Name
                </span>
                <div className="font-bold text-slate-900 dark:text-white">
                  {selectedEnquiry.studentName}
                </div>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                  Class Applying For
                </span>
                <div className="font-bold text-blue-600 dark:text-blue-400">
                  {selectedEnquiry.classApplyingFor}
                </div>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                  Date of Birth / Gender
                </span>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {selectedEnquiry.dob || 'Not provided'}{' '}
                  {selectedEnquiry.gender && `(${selectedEnquiry.gender})`}
                </div>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                  Parent / Guardian
                </span>
                <div className="font-bold text-slate-900 dark:text-white">
                  {selectedEnquiry.parentName}
                </div>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                  Contact Mobile
                </span>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {selectedEnquiry.phone}
                </div>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                  Email
                </span>
                <div className="text-slate-700 dark:text-slate-300">
                  {selectedEnquiry.email || 'None'}
                </div>
              </div>

              {selectedEnquiry.previousSchool && (
                <div className="sm:col-span-3">
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                    Previous School &amp; Board
                  </span>
                  <div className="text-slate-800 dark:text-slate-200 font-medium">
                    {selectedEnquiry.previousSchool}
                  </div>
                </div>
              )}

              {selectedEnquiry.address && (
                <div className="sm:col-span-3">
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                    Residential Address
                  </span>
                  <div className="text-slate-800 dark:text-slate-200 font-medium">
                    {selectedEnquiry.address}
                  </div>
                </div>
              )}
            </div>

            {/* Parent Message */}
            <div>
              <span className="text-xs text-slate-400 uppercase font-bold">
                Parent Enquiries / Remarks
              </span>
              <div className="mt-1 p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {selectedEnquiry.message || 'No additional remarks provided.'}
              </div>
            </div>

            {/* Admin Notes */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-slate-400 uppercase font-bold">
                  Internal Admissions Notes &amp; Verification Remarks
                </span>
                <button
                  onClick={handleSaveNotes}
                  className="text-xs text-blue-600 dark:text-blue-400 font-bold hover:underline cursor-pointer"
                >
                  Save Note
                </button>
              </div>
              <textarea
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                rows={3}
                placeholder="Add verification notes, document checklist status, interview schedule..."
                className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Status Control & Actions */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500">Update Status:</span>
                <select
                  value={selectedEnquiry.status}
                  onChange={(e) =>
                    handleUpdateStatus(selectedEnquiry.id!, e.target.value as Enquiry['status'])
                  }
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none"
                >
                  <option value="new">NEW (Under Scrutiny)</option>
                  <option value="approved">APPROVED (Seat Allotted)</option>
                  <option value="contacted">CONTACTED (Follow-up)</option>
                  <option value="follow-up">FOLLOW-UP (Need Docs)</option>
                  <option value="rejected">REJECTED (Declined)</option>
                  <option value="resolved">RESOLVED</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`tel:${selectedEnquiry.phone}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call Parent</span>
                </a>
                <Button
                  onClick={() => setSelectedEnquiry(null)}
                  variant="secondary"
                  size="sm"
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Contact Message Detail Modal */}
      {selectedMessage && (
        <Modal
          isOpen={!!selectedMessage}
          onClose={() => setSelectedMessage(null)}
          title={`Message from ${selectedMessage.name}`}
          description={selectedMessage.subject || 'General Website Contact Message'}
          size="md"
        >
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-sm">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Sender Name</span>
                <div className="font-bold text-slate-900 dark:text-white">{selectedMessage.name}</div>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Phone</span>
                <div className="font-semibold text-slate-800 dark:text-slate-200">{selectedMessage.phone}</div>
              </div>
              {selectedMessage.email && (
                <div className="sm:col-span-2">
                  <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Email</span>
                  <div className="font-medium text-slate-800 dark:text-slate-200">{selectedMessage.email}</div>
                </div>
              )}
            </div>

            <div>
              <span className="text-xs text-slate-400 uppercase font-bold">Message</span>
              <div className="mt-1 p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                {selectedMessage.message}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500">Status:</span>
                <select
                  value={selectedMessage.status}
                  onChange={(e) =>
                    handleUpdateMessageStatus(selectedMessage.id!, e.target.value as ContactMessage['status'])
                  }
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none"
                >
                  <option value="new">NEW</option>
                  <option value="read">READ</option>
                  <option value="replied">REPLIED</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                {selectedMessage.email && (
                  <a
                    href={`mailto:${selectedMessage.email}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Email Sender</span>
                  </a>
                )}
                <a
                  href={`tel:${selectedMessage.phone}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 text-slate-900 dark:text-white text-xs font-semibold transition"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call</span>
                </a>
                <Button onClick={() => setSelectedMessage(null)} variant="secondary" size="sm">
                  Close
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={deleteTarget?.type === 'message' ? 'Delete Contact Message' : 'Delete Admission Application'}
        message={
          deleteTarget?.type === 'message'
            ? 'Are you sure you want to permanently delete this contact message? This action cannot be undone.'
            : 'Are you sure you want to permanently delete this admission enquiry? This action cannot be undone.'
        }
      />
    </div>
  );
}
