'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { defaultAdmissionsContent } from '@/lib/defaultData';
import { enquiryRepository, admissionsRepository } from '@/lib/repositories';
import { Enquiry, AdmissionsContent } from '@/types';
import {
  FileText,
  CheckCircle,
  AlertCircle,
  Send,
  Sparkles,
  Search,
  Copy,
  Check,
  Phone,
  Clock,
  ArrowRight,
  Mail,
  ShieldCheck,
  GraduationCap,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '@/contexts/LanguageContext';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';

export default function AdmissionsPage() {
  const { t, getLocalized, language } = useLanguage();
  const isTa = language === 'ta';

  const [content, setContent] = useState<AdmissionsContent>(defaultAdmissionsContent);

  useEffect(() => {
    let isMounted = true;
    admissionsRepository.get().then((data) => {
      if (isMounted && data) {
        setContent(data);
      }
    }).catch((err) => {
      console.warn('Failed to load admissions content from repository:', err);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const [activeTab, setActiveTab] = useState<'form' | 'tracker' | 'guidelines'>('form');

  // Registration Form State
  const [formData, setFormData] = useState({
    parentName: '',
    studentName: '',
    dob: '',
    gender: 'male',
    phone: '',
    email: '',
    address: '',
    classApplyingFor: 'LKG',
    previousSchool: '',
    message: '',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedApp, setSubmittedApp] = useState<{
    appNo: string;
    studentName: string;
    classApplyingFor: string;
    phone: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Application Tracker State
  const [trackQuery, setTrackQuery] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [isTracking, setIsTracking] = useState(false);
  const [trackedRecord, setTrackedRecord] = useState<Enquiry | null>(null);
  const [trackSearched, setTrackSearched] = useState(false);

  const classOptions = isTa
    ? [
        { value: 'LKG', label: 'LKG (தொடக்க வகுப்பு)' },
        { value: 'UKG', label: 'UKG (முன்தொடக்க வகுப்பு)' },
        { value: 'Grade 1', label: '1-ஆம் வகுப்பு' },
        { value: 'Grade 2', label: '2-ஆம் வகுப்பு' },
        { value: 'Grade 3', label: '3-ஆம் வகுப்பு' },
        { value: 'Grade 4', label: '4-ஆம் வகுப்பு' },
        { value: 'Grade 5', label: '5-ஆம் வகுப்பு' },
        { value: 'Grade 6', label: '6-ஆம் வகுப்பு (தமிழ் & ஆங்கில வழி)' },
        { value: 'Grade 7', label: '7-ஆம் வகுப்பு (தமிழ் & ஆங்கில வழி)' },
        { value: 'Grade 8', label: '8-ஆம் வகுப்பு (NMMS உதவித்தொகை சிறப்புப் பிரிவு)' },
        { value: 'Grade 9', label: '9-ஆம் வகுப்பு (TRUST ஊரகத் திறனாய்வுப் பயிற்சி)' },
        { value: 'Grade 10', label: '10-ஆம் வகுப்பு (SSLC அரசுப் பொதுத்தேர்வு)' },
        { value: 'Grade 11 - Group I (Bio-Maths)', label: '11-ஆம் வகுப்பு – குரூப் I: பயோ-மேக்ஸ் (கணிதம், இயற்பியல், வேதியியல், உயிரியல்)' },
        { value: 'Grade 11 - Group I (Computer Science)', label: '11-ஆம் வகுப்பு – குரூப் I: கணினி அறிவியல் (கணிதம், இயற்பியல், வேதியியல், CS)' },
        { value: 'Grade 11 - Group II (Pure Science)', label: '11-ஆம் வகுப்பு – குரூப் II: தூய அறிவியல் (இயற்பியல், வேதியியல், தாவரவியல், விலங்கியல்)' },
        { value: 'Grade 11 - Group III (Commerce & CA)', label: '11-ஆம் வகுப்பு – குரூப் III (ii): வணிகவியல், கணக்குப்பதிவியல், பொருளியல், கணினிப் பயன்பாடுகள்' },
        { value: 'Grade 11 - Group III (Commerce & BM)', label: '11-ஆம் வகுப்பு – குரூப் III (iii): வணிகவியல், கணக்குப்பதிவியல், பொருளியல், வணிகக் கணிதம்' },
        { value: 'Grade 11 - Group III (Commerce & History)', label: '11-ஆம் வகுப்பு – குரூப் III (i): வணிகவியல், கணக்குப்பதிவியல், பொருளியல், வரலாறு' },
        { value: 'Grade 11 - Group IV (Vocational Auditing)', label: '11-ஆம் வகுப்பு – குரூப் IV தொழிற்கல்வி: வணிகவியல், தணிக்கையியல் (Auditing), கணக்குப்பதிவியல், வேலைவாய்ப்புத் திறன்' },
      ]
    : [
        { value: 'LKG', label: 'LKG (Lower Kindergarten)' },
        { value: 'UKG', label: 'UKG (Upper Kindergarten)' },
        { value: 'Grade 1', label: 'Grade 1' },
        { value: 'Grade 2', label: 'Grade 2' },
        { value: 'Grade 3', label: 'Grade 3' },
        { value: 'Grade 4', label: 'Grade 4' },
        { value: 'Grade 5', label: 'Grade 5' },
        { value: 'Grade 6', label: 'Grade 6 (Tamil & English Medium)' },
        { value: 'Grade 7', label: 'Grade 7 (Tamil & English Medium)' },
        { value: 'Grade 8', label: 'Grade 8 (NMMS Scholarship Coaching)' },
        { value: 'Grade 9', label: 'Grade 9 (TRUST Exam Coaching)' },
        { value: 'Grade 10', label: 'Grade 10 (SSLC Board Preparation)' },
        { value: 'Grade 11 - Group I (Bio-Maths)', label: 'Grade 11 – Group I (Bio-Maths): Maths, Physics, Chemistry, Biology' },
        { value: 'Grade 11 - Group I (Computer Science)', label: 'Grade 11 – Group I (Computer Science): Maths, Physics, Chemistry, Computer Science' },
        { value: 'Grade 11 - Group II (Pure Science)', label: 'Grade 11 – Group II (Pure Science): Physics, Chemistry, Botany, Zoology' },
        { value: 'Grade 11 - Group III (Commerce & CA)', label: 'Grade 11 – Group III (ii): Commerce, Accountancy, Economics, Computer Applications' },
        { value: 'Grade 11 - Group III (Commerce & BM)', label: 'Grade 11 – Group III (iii): Commerce, Accountancy, Economics, Business Maths' },
        { value: 'Grade 11 - Group III (Commerce & History)', label: 'Grade 11 – Group III (i): Commerce, Accountancy, Economics, History' },
        { value: 'Grade 11 - Group IV (Vocational Auditing)', label: 'Grade 11 – Group IV (Vocational): Commerce, Auditing, Accountancy, Employment Skills' },
      ];

  const genderOptions = [
    { value: 'male', label: t('admissions.genderMale', 'Male') },
    { value: 'female', label: t('admissions.genderFemale', 'Female') },
    { value: 'other', label: t('admissions.genderOther', 'Other') },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.parentName.trim() || !formData.studentName.trim() || !formData.phone.trim()) {
      toast.error(t('contact.errorRequired', 'Please complete all required fields.'));
      return;
    }

    const phoneDigits = formData.phone.replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      toast.error(
        isTa
          ? 'சரியான 10 இலக்க கைபேசி எண்ணை உள்ளிடவும்.'
          : 'Please enter a valid 10-digit parent mobile number.'
      );
      return;
    }

    setIsSubmitting(true);
    const appNumber = `ADM-${new Date().getFullYear()}-${crypto.randomUUID().toUpperCase()}`;
    const today = new Date().toISOString().split('T')[0];

    const applicationPayload: Enquiry = {
      applicationNumber: appNumber,
      parentName: formData.parentName.trim(),
      studentName: formData.studentName.trim(),
      dob: formData.dob || undefined,
      gender: formData.gender,
      phone: formData.phone.trim(),
      email: formData.email.trim(),
      address: formData.address.trim(),
      classApplyingFor: formData.classApplyingFor,
      previousSchool: formData.previousSchool.trim(),
      message: formData.message.trim(),
      source: 'admission',
      status: 'new',
      notes: 'Online application received via admissions portal. Initial verification pending.',
      applicationDate: today,
    };

    try {
      // Save locally first to IndexedDB
      await enquiryRepository.create(applicationPayload);

      setSubmittedApp({
        appNo: appNumber,
        studentName: formData.studentName,
        classApplyingFor: formData.classApplyingFor,
        phone: formData.phone.trim(),
      });

      toast.success(
        isTa
          ? `சேர்க்கை விண்ணப்பம் பதிவு செய்யப்பட்டது! விண்ணப்ப எண்: ${appNumber}`
          : `Admission application submitted! Application No: ${appNumber}`
      );

      // Reset form
      setFormData({
        parentName: '',
        studentName: '',
        dob: '',
        gender: 'male',
        phone: '',
        email: '',
        address: '',
        classApplyingFor: 'LKG',
        previousSchool: '',
        message: '',
      });
    } catch (error) {
      console.error('Error recording admission enquiry:', error);
      toast.error('Failed to submit application. Please try again or visit school office.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyAppNo = (num: string) => {
    navigator.clipboard.writeText(num);
    setCopied(true);
    toast.success('Application Number copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSearchTracking = async (queryToSearch?: string, phoneToSearch?: string) => {
    const term = (queryToSearch ?? trackQuery).trim().toUpperCase();
    const phoneDigits = (phoneToSearch ?? trackPhone).replace(/\D/g, '');
    if (!term || phoneDigits.length < 10) {
      toast.error(isTa ? 'விண்ணப்ப எண் மற்றும் 10 இலக்க தொலைபேசி எண்ணை உள்ளிடவும்.' : 'Enter both the Application Number and 10-digit registered Phone Number.');
      return;
    }

    setIsTracking(true);
    setTrackSearched(true);
    try {
      const res = await fetch('/api/admissions/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationNumber: term, phone: phoneDigits }),
      });

      const data = await res.json();

      if (res.status === 429) {
        toast.error(data.message || 'Rate limit exceeded. Please wait a moment.');
        setTrackedRecord(null);
        return;
      }

      if (data.requiresOfficeContact || res.status === 503) {
        toast.info(data.message || (isTa ? 'அலுவலகத்தைத் தொடர்பு கொள்ளவும்.' : 'Please contact the school office for application status.'));
        setTrackedRecord(null);
        return;
      }

      if (data.success && data.result) {
        setTrackedRecord(data.result);
        toast.success(isTa ? 'விண்ணப்ப நிலை கண்டறியப்பட்டது.' : 'Application record verified successfully.');
      } else {
        setTrackedRecord(null);
        toast.info(
          data.message ||
          (isTa
            ? 'விண்ணப்பம் கிடைக்கவில்லை. தயவுசெய்து எண்களைச் சரிபார்க்கவும்.'
            : 'No matching application found. Please verify Application Number and Phone.')
        );
      }
    } catch (err) {
      console.error('Tracking query failed:', err);
      toast.error('Error verifying application. Please try again.');
    } finally {
      setIsTracking(false);
    }
  };

  const announcementText = getLocalized(content, 'announcement');
  const eligibilityText = getLocalized(content, 'eligibility');
  const feeInfo = getLocalized(content, 'feeInformation');

  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <main id="main-content" className="flex-1 bg-slate-50/50 dark:bg-slate-950">
        <Breadcrumbs items={[{ label: t('nav.admissions', 'Admissions') }]} />
        {/* Hero Banner */}
        <section className="relative py-20 lg:py-28 bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 text-white overflow-hidden">
          <div className="container-main relative z-10 text-center">
            {content.announcementActive && (
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30 text-xs sm:text-sm font-bold uppercase tracking-wider mb-6 animate-pulse-soft">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>{announcementText}</span>
              </div>
            )}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold font-heading text-white tracking-tight">
              {t('admissions.heroTitle', 'Admissions Open 2025–2026')}
            </h1>
            <p className="mt-4 text-base sm:text-lg text-blue-100 max-w-2xl mx-auto leading-relaxed">
              {t(
                'admissions.heroDescription',
                'Join the S.U.M. School family. We welcome online applications for Primary (LKG–5th), Secondary (6th–10th), and Higher Secondary (11th & 12th).'
              )}
            </p>

            {/* Navigation Tabs */}
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <button
                onClick={() => setActiveTab('form')}
                className={`px-6 py-2.5 rounded-full text-xs sm:text-sm font-bold transition shadow-sm cursor-pointer ${
                  activeTab === 'form'
                    ? 'bg-amber-400 text-slate-950 shadow-amber-400/20'
                    : 'bg-white/10 hover:bg-white/20 text-white backdrop-blur-md border border-white/10'
                }`}
              >
                {t('admissions.tabApplication', 'Online Admission Registration')}
              </button>
              <button
                onClick={() => setActiveTab('tracker')}
                className={`px-6 py-2.5 rounded-full text-xs sm:text-sm font-bold transition shadow-sm cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'tracker'
                    ? 'bg-amber-400 text-slate-950 shadow-amber-400/20'
                    : 'bg-white/10 hover:bg-white/20 text-white backdrop-blur-md border border-white/10'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span>{t('admissions.tabStatus', 'Track Application Status')}</span>
              </button>
              <button
                onClick={() => setActiveTab('guidelines')}
                className={`px-6 py-2.5 rounded-full text-xs sm:text-sm font-bold transition shadow-sm cursor-pointer ${
                  activeTab === 'guidelines'
                    ? 'bg-amber-400 text-slate-950 shadow-amber-400/20'
                    : 'bg-white/10 hover:bg-white/20 text-white backdrop-blur-md border border-white/10'
                }`}
              >
                {t('admissions.tabProcedure', 'Criteria & Guidelines')}
              </button>
            </div>
          </div>
        </section>

        {/* Content Section */}
        <section className="section-padding">
          <div className="container-main">
            {/* TAB 1: Online Admission Form */}
            {activeTab === 'form' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
                <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-3xl p-8 sm:p-10 border border-slate-200/80 dark:border-slate-800 shadow-sm">
                  <div className="mb-6">
                    <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      {isTa ? 'இணையவழி விண்ணப்பம்' : 'Online Registration'}
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-bold font-heading text-slate-900 dark:text-white mt-1">
                      {t('admissions.enquiryFormTitle', 'Online Admission Registration')}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                      {t(
                        'admissions.enquiryFormDesc',
                        'Please fill the applicant and guardian details. You will receive an official Application Tracking Number immediately upon submission.'
                      )}
                    </p>
                  </div>

                  {submittedApp ? (
                    <div className="p-8 rounded-3xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center space-y-4 animate-scale-in">
                      <div className="w-14 h-14 rounded-2xl bg-emerald-500 text-white flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/30">
                        <CheckCircle className="w-8 h-8" />
                      </div>
                      <h3 className="text-xl font-bold text-emerald-950 dark:text-emerald-100 font-heading">
                        {t('admissions.submissionSuccessTitle', 'Application Registered Successfully!')}
                      </h3>
                      <p className="text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 max-w-md mx-auto">
                        {t(
                          'admissions.saveAppNoHelp',
                          'Please save this Application Number to track your admission progress and verification status.'
                        )}
                      </p>

                      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 inline-flex flex-col sm:flex-row items-center gap-4 shadow-sm">
                        <div className="text-left">
                          <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                            {t('admissions.appNoGenerated', 'Application Tracking Number')}
                          </span>
                          <div className="text-2xl font-black font-mono text-blue-600 dark:text-blue-400">
                            {submittedApp.appNo}
                          </div>
                        </div>
                        <Button
                          onClick={() => handleCopyAppNo(submittedApp.appNo)}
                          variant="secondary"
                          size="sm"
                          leftIcon={copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                        >
                          {copied ? 'Copied!' : 'Copy Code'}
                        </Button>
                      </div>

                      <div className="flex flex-wrap justify-center gap-3 pt-3">
                        <Button
                          onClick={() => {
                            setTrackQuery(submittedApp.appNo);
                            setTrackPhone(submittedApp.phone);
                            setActiveTab('tracker');
                            handleSearchTracking(submittedApp.appNo, submittedApp.phone);
                          }}
                          variant="primary"
                          size="sm"
                          rightIcon={<ArrowRight className="w-4 h-4" />}
                        >
                          {t('admissions.trackNowBtn', 'Track Status Now')}
                        </Button>
                        <Button
                          onClick={() => setSubmittedApp(null)}
                          variant="outline"
                          size="sm"
                        >
                          {t('admissions.submitAnotherBtn', 'Submit Another Application')}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input
                          label={t('admissions.studentNameLabel', 'Student Full Name *')}
                          name="studentName"
                          required
                          placeholder={t('admissions.studentNamePlaceholder', 'Enter student name')}
                          value={formData.studentName}
                          onChange={(e) => setFormData({ ...formData, studentName: e.target.value })}
                        />

                        <Input
                          label={t('admissions.dobLabel', 'Date of Birth *')}
                          name="dob"
                          type="date"
                          required
                          value={formData.dob}
                          onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Select
                          label={t('admissions.genderLabel', 'Gender *')}
                          name="gender"
                          options={genderOptions}
                          value={formData.gender}
                          onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                        />

                        <Select
                          label={t('admissions.classApplyingLabel', 'Class / Grade Applying For *')}
                          name="classApplyingFor"
                          options={classOptions}
                          value={formData.classApplyingFor}
                          onChange={(e) => setFormData({ ...formData, classApplyingFor: e.target.value })}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input
                          label={t('admissions.parentNameLabel', 'Parent / Guardian Full Name *')}
                          name="parentName"
                          required
                          placeholder={t('admissions.parentNamePlaceholder', "Enter parent's full name")}
                          value={formData.parentName}
                          onChange={(e) => setFormData({ ...formData, parentName: e.target.value })}
                        />

                        <Input
                          label={t('admissions.phoneLabel', 'Contact Mobile Number *')}
                          name="phone"
                          type="tel"
                          required
                          placeholder={t('admissions.phonePlaceholder', '10-digit mobile number')}
                          value={formData.phone}
                          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Input
                          label={t('admissions.emailLabel', 'Email Address (Optional)')}
                          name="email"
                          type="email"
                          placeholder={t('admissions.emailPlaceholder', 'parent@example.com')}
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        />

                        <Input
                          label={t('admissions.prevSchoolLabel', 'Previous School Details')}
                          name="previousSchool"
                          placeholder={t('admissions.prevSchoolPlaceholder', 'Previous school, location, and marks')}
                          value={formData.previousSchool}
                          onChange={(e) => setFormData({ ...formData, previousSchool: e.target.value })}
                        />
                      </div>

                      <Textarea
                        label={t('admissions.addressLabel', 'Residential Address *')}
                        name="address"
                        required
                        rows={2}
                        placeholder={t('admissions.addressPlaceholder', 'Door No., Street Name, Village/Town, District, Pincode')}
                        value={formData.address}
                        onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      />

                      <Textarea
                        label={t('admissions.messageLabel', 'Specific Enquiries or Questions')}
                        name="message"
                        rows={2}
                        placeholder={t(
                          'admissions.messagePlaceholder',
                          'Mention medium preference (Tamil/English), bus route requirement, or stream choice.'
                        )}
                        value={formData.message}
                        onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      />

                      <Button
                        type="submit"
                        variant="accent"
                        size="lg"
                        className="w-full mt-3"
                        isLoading={isSubmitting}
                        rightIcon={<Send className="w-4 h-4" />}
                      >
                        {t('admissions.submitEnquiryBtn', 'Submit Official Admission Application')}
                      </Button>
                    </form>
                  )}
                </div>

                {/* Right Side: Quick Info & Document Checklist */}
                <div className="lg:col-span-5 space-y-6">
                  {/* Status Checker Mini-Card */}
                  <div className="p-6 rounded-3xl bg-blue-900 text-white shadow-md relative overflow-hidden">
                    <div className="relative z-10">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-800/80 text-blue-200 text-xs font-bold mb-3">
                        <Search className="w-3.5 h-3.5" />
                        <span>Already Registered?</span>
                      </div>
                      <h3 className="text-xl font-bold font-heading">
                        Check Your Application Status
                      </h3>
                      <p className="text-xs text-blue-200 mt-1 leading-relaxed">
                        Track verification progress, interview dates, or seat allotment status in real-time.
                      </p>
                      <Button
                        onClick={() => setActiveTab('tracker')}
                        variant="accent"
                        size="sm"
                        className="mt-4"
                        rightIcon={<ArrowRight className="w-4 h-4" />}
                      >
                        Launch Status Tracker
                      </Button>
                    </div>
                  </div>

                  {/* Required Documents Checklist */}
                  <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
                    <h3 className="text-base font-bold font-heading text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                      <FileText className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      {t('admissions.docsTitle', 'Mandatory Document Checklist')}
                    </h3>
                    <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                      {(isTa && content.requiredDocuments_ta
                        ? content.requiredDocuments_ta
                        : content.requiredDocuments
                      ).map((doc: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{doc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Helpline Assistance */}
                  <div className="p-6 rounded-3xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                        <Phone className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-xs text-slate-500 font-bold uppercase">
                          Admissions Campus Office
                        </div>
                        <Link
                          href="/contact"
                          className="text-base font-extrabold text-slate-900 dark:text-white hover:text-blue-600 transition"
                        >
                          Royappanpatti Campus
                        </Link>
                      </div>
                    </div>
                    <div className="mt-3 text-xs text-slate-600 dark:text-slate-400">
                      Working hours: Monday to Friday (9:00 AM – 4:30 PM). Royappanpatti, Theni District.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Application Status Tracker */}
            {activeTab === 'tracker' && (
              <div className="max-w-3xl mx-auto space-y-8">
                <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-200/80 dark:border-slate-800 shadow-sm text-center">
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    {isTa ? 'சேர்க்கை கண்காணிப்பு' : 'Application Tracking System'}
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold font-heading text-slate-900 dark:text-white mt-1">
                    {t('admissions.tabStatus', 'Track Application Status')}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-2 max-w-lg mx-auto">
                    Enter the full application number and registered phone number to check your status.
                  </p>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSearchTracking();
                    }}
                    className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl mx-auto text-left"
                  >
                    <Input
                      name="applicationNumber"
                      label={isTa ? 'விண்ணப்ப எண் *' : 'Application Number *'}
                      placeholder="ADM-2026-…"
                      value={trackQuery}
                      onChange={(e) => setTrackQuery(e.target.value)}
                      required
                    />
                    <Input
                      name="registeredPhone"
                      label={isTa ? 'பதிவு செய்யப்பட்ட தொலைபேசி எண் *' : 'Registered Phone *'}
                      type="tel"
                      inputMode="numeric"
                      placeholder="10-digit mobile number"
                      value={trackPhone}
                      onChange={(e) => setTrackPhone(e.target.value)}
                      required
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      isLoading={isTracking}
                      leftIcon={<Search className="w-4 h-4" />}
                      className="sm:col-span-2 mt-2 w-full"
                    >
                      {t('admissions.trackNowBtn', 'Track Status')}
                    </Button>
                  </form>

                </div>

                {/* Tracked Record Result */}
                {trackSearched && trackedRecord && (
                  <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-6 animate-scale-in">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-2.5 py-1 rounded-md border border-blue-200 dark:border-blue-800">
                            {trackedRecord.applicationNumber || 'APPLICATION'}
                          </span>
                          <span className="text-xs text-slate-400">
                            Registered on {trackedRecord.applicationDate || 'Recent'}
                          </span>
                        </div>
                        <h3 className="text-2xl font-bold font-heading text-slate-900 dark:text-white mt-1">
                          {trackedRecord.studentName}
                        </h3>
                        <p className="text-xs font-semibold text-slate-500">
                          Class Applied: {trackedRecord.classApplyingFor}
                        </p>
                      </div>

                      <div>
                        {trackedRecord.status === 'approved' && (
                          <Badge variant="success" className="text-sm px-3 py-1">
                            ADMISSION APPROVED
                          </Badge>
                        )}
                        {trackedRecord.status === 'contacted' && (
                          <Badge variant="info" className="text-sm px-3 py-1">
                            PARENTS CONTACTED
                          </Badge>
                        )}
                        {trackedRecord.status === 'new' && (
                          <Badge variant="warning" className="text-sm px-3 py-1">
                            UNDER SCRUTINY
                          </Badge>
                        )}
                        {trackedRecord.status === 'follow-up' && (
                          <Badge variant="warning" className="text-sm px-3 py-1">
                            ADDITIONAL INFO NEEDED
                          </Badge>
                        )}
                        {trackedRecord.status === 'rejected' && (
                          <Badge variant="danger" className="text-sm px-3 py-1">
                            APPLICATION DECLINED
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* Progress Milestones */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 py-2">
                      <div className="flex flex-col items-center text-center p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
                        <CheckCircle className="w-5 h-5 text-emerald-600 mb-1" />
                        <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">1. Submitted</span>
                        <span className="text-[10px] text-emerald-700 dark:text-emerald-400">Registered</span>
                      </div>
                      <div className={`flex flex-col items-center text-center p-3 rounded-2xl border ${
                        trackedRecord.status !== 'new'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                          : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'
                      }`}>
                        <Clock className={`w-5 h-5 mb-1 ${trackedRecord.status !== 'new' ? 'text-emerald-600' : 'text-amber-600 animate-spin-slow'}`} />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">2. Scrutiny</span>
                        <span className="text-[10px] text-slate-500">Document Check</span>
                      </div>
                      <div className={`flex flex-col items-center text-center p-3 rounded-2xl border ${
                        trackedRecord.status === 'approved'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                      }`}>
                        <ShieldCheck className={`w-5 h-5 mb-1 ${trackedRecord.status === 'approved' ? 'text-emerald-600' : 'text-slate-400'}`} />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">3. Decision</span>
                        <span className="text-[10px] text-slate-500">{trackedRecord.status.toUpperCase()}</span>
                      </div>
                      <div className={`flex flex-col items-center text-center p-3 rounded-2xl border ${
                        trackedRecord.status === 'approved'
                          ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 opacity-60'
                      }`}>
                        <GraduationCap className={`w-5 h-5 mb-1 ${trackedRecord.status === 'approved' ? 'text-blue-600' : 'text-slate-400'}`} />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">4. Enrollment</span>
                        <span className="text-[10px] text-slate-500">ID &amp; Admission No</span>
                      </div>
                    </div>

                    {/* Official Remarks */}
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                      <span className="text-xs font-bold uppercase text-slate-500">
                        Official Admissions Office Note:
                      </span>
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-1 leading-relaxed">
                        {trackedRecord.status === 'approved'
                          ? 'Your application has been approved. Contact the school office for enrollment instructions.'
                          : trackedRecord.status === 'rejected'
                            ? 'The school office has updated your application. Please contact the office for details.'
                            : 'Your application has been received. The admissions office will contact you if more information is needed.'}
                      </p>
                    </div>

                    {/* Assistance Action */}
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                      <span className="text-slate-500">
                        Need assistance or clarification on your admission?
                      </span>
                      <Link
                        href="/contact"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold transition"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Contact School Office</span>
                      </Link>
                    </div>
                  </div>
                )}

                {trackSearched && !trackedRecord && (
                  <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">
                    <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
                    <h4 className="text-lg font-bold text-slate-900 dark:text-white">
                      No Application Found
                    </h4>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      We could not find an admission record matching &ldquo;{trackQuery}&rdquo;. Please verify your tracking number or contact the school office directly.
                    </p>
                    <Button
                      onClick={() => setActiveTab('form')}
                      variant="primary"
                      size="sm"
                    >
                      Submit a New Application
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: Criteria & Guidelines */}
            {activeTab === 'guidelines' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
                <div className="lg:col-span-6 space-y-8">
                  <div>
                    <h3 className="text-xl font-bold font-heading text-slate-900 dark:text-white mb-3">
                      {t('admissions.eligibilityTitle', 'Eligibility & Age Criteria')}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {eligibilityText}
                    </p>
                  </div>

                  {/* Admission Steps */}
                  <div>
                    <h3 className="text-xl font-bold font-heading text-slate-900 dark:text-white mb-4">
                      {t('admissions.stepsTitle', 'Step-by-Step Admission Procedure')}
                    </h3>
                    <div className="space-y-4">
                      {content.procedure.map((p) => {
                        const stepTitle = getLocalized(p, 'title');
                        const stepDesc = getLocalized(p, 'description');

                        return (
                          <div
                            key={p.step}
                            className="flex items-start gap-4 p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm"
                          >
                            <div className="w-8 h-8 rounded-full bg-blue-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
                              {p.step}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 dark:text-white text-sm font-heading">
                                {stepTitle}
                              </div>
                              <div className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                                {stepDesc}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6 space-y-8">
                  {/* Required Documents */}
                  <div className="p-6 rounded-3xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900">
                    <h3 className="text-base font-bold font-heading text-blue-900 dark:text-blue-200 mb-3 flex items-center gap-2">
                      <FileText className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                      {t('admissions.docsTitle', 'Required Documents Checklist')}
                    </h3>
                    <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                      {(isTa && content.requiredDocuments_ta
                        ? content.requiredDocuments_ta
                        : content.requiredDocuments
                      ).map((doc: string, idx: number) => (
                        <li key={idx} className="flex items-center gap-2">
                          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>{doc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Fee Information Notice */}
                  <div className="p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs sm:text-sm text-slate-700 dark:text-slate-300 flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-amber-900 dark:text-amber-200">
                        {isTa ? 'கட்டணக் கொள்கை: ' : 'Fee Policy: '}
                      </span>
                      <span>{feeInfo}</span>
                    </div>
                  </div>

                  <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-2">
                      Ready to apply?
                    </h4>
                    <p className="text-xs text-slate-500 mb-4">
                      Submit your application online in just 2 minutes to reserve your interview slot.
                    </p>
                    <Button
                      onClick={() => setActiveTab('form')}
                      variant="primary"
                      size="sm"
                      rightIcon={<ArrowRight className="w-4 h-4" />}
                    >
                      Fill Online Admission Form
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Admissions Frequently Asked Questions */}
        <section className="py-16 bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-800">
          <div className="container-main max-w-4xl">
            <div className="text-center mb-10">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                {isTa ? 'அடிக்கடி கேட்கப்படும் கேள்விகள்' : 'Help & Clarity'}
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold font-heading text-slate-900 dark:text-white mt-2">
                {isTa ? 'மாணவர் சேர்க்கை வினா-விடைகள்' : 'Admissions Frequently Asked Questions'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                {isTa
                  ? 'சேர்க்கை நடைமுறைகள், ஆவணங்கள் மற்றும் பாடப்பிரிவுகள் பற்றிய பொதுவான கேள்விகள்.'
                  : 'Common questions about admission eligibility, required certificates, and academic streams.'}
              </p>
            </div>

            <div className="space-y-4">
              {[
                {
                  q: isTa
                    ? 'ராயப்பன்பட்டி சவரியப்ப உடையார் நினைவுப் பள்ளியில் சேர்க்கைக்கு விண்ணப்பிப்பது எப்படி?'
                    : 'How do I apply for admission to S.U.M. Higher Secondary & Primary School?',
                  a: isTa
                    ? 'பெற்றோர்கள் அல்லது மாணவர்கள் இணையதள சேர்க்கை படிவம் மூலம் ஆன்லைனில் விண்ணப்பிக்கலாம் அல்லது ராயப்பன்பட்டியில் உள்ள பள்ளி அலுவலகத்திற்கு நேரில் வருகை தந்து விண்ணப்பப் படிவத்தைப் பெறலாம்.'
                    : 'Parents and guardians can submit an online admission enquiry through our official web portal or visit the school administrative office in Royappanpatti during school working hours.',
                },
                {
                  q: isTa
                    ? 'மேல்நிலை வகுப்பில் (11 & 12) என்னென்ன பாடப்பிரிவுகள் (Groups) உள்ளன?'
                    : 'What groups are available for Higher Secondary (Class 11 & 12)?',
                  a: isTa
                    ? 'தமிழ்நாடு மாநிலப் பாடத்திட்டத்தின் கீழ் அனைத்துப் பிரிவுகளும் தமிழ் மற்றும் ஆங்கில வழியில் கற்பிக்கப்படுகின்றன: \n• குரூப் I (A): பயோ-மேக்ஸ் (கணிதம், இயற்பியல், வேதியியல், உயிரியல்)\n• குரூப் I (B): கணினி அறிவியல் (கணிதம், இயற்பியல், வேதியியல், கணினி அறிவியல்)\n• குரூப் II: தூய அறிவியல் (இயற்பியல், வேதியியல், தாவரவியல், விலங்கியல்)\n• குரூப் III: வணிகவியல், கணக்குப்பதிவியல், பொருளியல் (வரலாறு / கணினி பயன்பாடுகள் / வணிகக் கணிதம்)\n• குரூப் IV (தொழிற்கல்வி): வணிகவியல், தணிக்கையியல் (Auditing), கணக்குப்பதிவியல், வேலைவாய்ப்புத் திறன்கள்.'
                    : 'All streams are offered in both Tamil Medium & English Medium under the Tamil Nadu State Board:\n• Group I (A): Bio-Maths (Mathematics, Physics, Chemistry, Biology)\n• Group I (B): Computer Science (Mathematics, Physics, Chemistry, Computer Science)\n• Group II: Pure Science (Physics, Chemistry, Botany, Zoology)\n• Group III: Commerce, Accountancy, Economics (with History / Computer Applications / Business Maths options)\n• Group IV (Vocational Stream): Commerce, Auditing, Accountancy, and Employment Skills.',
                },
                {
                  q: isTa
                    ? 'NMMS மற்றும் TRUST உதவித்தொகைத் தேர்வுகளுக்கு பள்ளியில் பயிற்சி அளிக்கப்படுகிறதா?'
                    : 'Does the school offer coaching for NMMS and TRUST scholarship examinations?',
                  a: isTa
                    ? 'ஆம்! 8-ஆம் வகுப்பு மாணவர்களுக்கு தேசிய வருவாய் வழி மற்றும் திறன் படிப்புதவித் தொகைத் தேர்வுக்கு (NMMS) தனிப் பிரிவுகள் இயங்குகின்றன. மேலும் 9-ஆம் வகுப்பு மாணவர்களுக்கு தமிழ்நாடு ஊரகத் திறனாய்வுத் தேர்வுக்கான (TRUST Exam) சிறப்பு மாதிரித் தேர்வுகள் மற்றும் பயிற்சி வகுப்புகள் நடத்தப்படுகின்றன.'
                    : 'Yes! We conduct dedicated special sections for Class 8 students preparing for the National Means-cum-Merit Scholarship (NMMS) Exam. In addition, comprehensive coaching and model test series are provided for the Tamil Nadu Rural Students Talent Search (TRUST) Examination in Class 9.',
                },
                {
                  q: isTa
                    ? 'சேர்க்கையின் போது சமர்ப்பிக்க வேண்டிய முக்கிய ஆவணங்கள் எவை?'
                    : 'What documents are required during school admission?',
                  a: isTa
                    ? 'மாணவரின் பிறப்புச் சான்றிதழ், முந்தைய பள்ளியின் மாற்றுச் சான்றிதழ் (TC), சாதிச் சான்றிதழ், ஆதார் அட்டை நகல் மற்றும் சமீபத்திய பாஸ்போர்ட் அளவு புகைப்படங்கள் அவசியம்.'
                    : 'Essential documents include student birth certificate, Transfer Certificate (TC) from the previous institution, Community Certificate, Aadhaar card photocopy, and recent passport-size photographs.',
                },
                {
                  q: isTa
                    ? 'கிராமப்புற மாணவர்களுக்கு பள்ளிப் பேருந்து வசதி உள்ளதா?'
                    : 'Is bus transportation provided for students from nearby villages?',
                  a: isTa
                    ? 'ஆம், ராயப்பன்பட்டி, உத்தமபாளையம், சின்னமனூர், கொம்பை மற்றும் கம்பம் பள்ளத்தாக்கின் சுற்றுவட்டார கிராமங்களை இணைக்கும் பாதுகாப்பான பள்ளிப் பேருந்து வசதி இயங்குகிறது.'
                    : 'Yes, our school operates dedicated bus routes serving Royappanpatti, Uthamapalayam, Chinnamanur, Kombai, Cumbum Valley, and surrounding residential localities with certified safety standards.',
                },
              ].map((faq, idx) => (
                <div
                  key={idx}
                  className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 transition"
                >
                  <h3 className="font-bold text-base text-slate-900 dark:text-white mb-2 flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 text-xs flex items-center justify-center font-bold shrink-0">
                      Q
                    </span>
                    {faq.q}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 pl-8 leading-relaxed">
                    {faq.a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
