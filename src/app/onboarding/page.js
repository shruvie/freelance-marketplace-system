'use client';
import { PROFESSIONAL_TITLES, SERVICES, SKILLS_LIST } from '@/lib/profileOptions';
import { Skeleton, SkeletonRegion, FormSkeleton } from '@/components/Skeleton';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import AuthShell from '@/components/AuthShell';
import CountrySelect from '@/components/CountrySelect';
import { Camera, MapPin, ArrowRight, Check, X } from 'lucide-react';
import { api } from '@/lib/api';
import { searchPlaces } from '@/lib/places';
import { DEFAULT_COUNTRY, findCountryByName } from '@/lib/countries';
import toast from 'react-hot-toast';




// ---------------------------------------------------------
// CLIENT ONBOARDING OPTIONS
// ---------------------------------------------------------
const CLIENT_STEP_COUNT = 5;
const FREELANCER_STEP_COUNT = 7;

const CLIENT_TYPES = [
  { id: 'Individual', label: 'Individual', desc: 'Hiring for a personal or side project' },
  { id: 'Startup', label: 'Startup', desc: 'An early-stage team building a product' },
  { id: 'Small Business', label: 'Small business', desc: 'An established business with a small team' },
  { id: 'Company/Organization', label: 'Company or organisation', desc: 'A larger company, institution or non-profit' },
  { id: 'Agency', label: 'Agency', desc: 'Hiring on behalf of your own clients' },
];

const INDUSTRIES = [
  'Technology & Software', 'E-commerce & Retail', 'Finance & Fintech', 'Healthcare', 'Education',
  'Marketing & Advertising', 'Media & Entertainment', 'Real Estate', 'Manufacturing',
  'Logistics & Transport', 'Hospitality & Travel', 'Non-profit', 'Other',
];

const COMPANY_SIZES = [
  { value: '1-10', label: '1–10 people' },
  { value: '11-50', label: '11–50 people' },
  { value: '51-200', label: '51–200 people' },
  { value: '201+', label: '201+ people' },
];

const HIRING_SERVICES = [
  'Web Development', 'Mobile Apps', 'UI/UX Design', 'AI & Machine Learning', 'Data & Analytics',
  'DevOps & Cloud', 'Content Writing', 'Marketing & SEO', 'Graphic Design', 'Video & Animation',
  'Virtual Assistance', 'Other',
];

const PROJECT_DURATIONS = ['Less than 1 month', '1-3 months', '3-6 months', '6+ months', 'Ongoing'];

const EXPERIENCE_LEVELS = [
  { id: 'Entry', desc: 'Lower rates, simpler tasks' },
  { id: 'Intermediate', desc: 'Solid experience, fair rates' },
  { id: 'Expert', desc: 'Top specialists for complex work' },
];

const LOCATION_PREFS = ['Anywhere', 'My country', 'Similar time zone'];
const COMMUNICATION_PREFS = ['Chat', 'Email', 'Video calls', 'No preference'];
const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AUD', 'CAD'];

const TIME_ZONES = (() => {
  try {
    return typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  } catch (_) {
    return [];
  }
})();

const INPUT_CLS = 'block w-full sm:text-sm border-gray-200 rounded-md py-2.5 px-3 border focus:ring-[#34C759] focus:border-[#34C759] text-gray-900 placeholder-gray-400';

function FieldLabel({ children, required = false, hint }) {
  return (
    <label className="flex items-baseline justify-between text-sm font-semibold text-gray-700 mb-2">
      <span>
        {children}
        {required && <span className="text-[#34C759] ml-0.5">*</span>}
      </span>
      {hint && <span className="text-[11.5px] font-normal text-gray-400">{hint}</span>}
    </label>
  );
}

function ChoiceRow({ label, options, value, onChange }) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <div className="flex flex-wrap gap-2">
        {options.map(option => (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            className={`px-3.5 py-2 rounded-full border text-[13px] font-medium transition-colors ${
              value === option ? 'border-[#34C759] bg-green-50 text-gray-900' : 'border-gray-200 text-gray-600 hover:border-gray-300'
            }`}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

function normalizeWebsite(url) {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export default function Onboarding() {
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [savingStep, setSavingStep] = useState(false);
  const [step, setStep] = useState(1);
  const [userRole, setUserRole] = useState('freelancer'); // Default, will fetch
  const totalSteps = userRole === 'client' ? CLIENT_STEP_COUNT : FREELANCER_STEP_COUNT;

  const [formData, setFormData] = useState({
    profile_picture: null,
    profile_picture_preview: null,
    location: '',

    // Freelancer
    title: '',
    bio: '',
    experience_years: '',
    employment_status: '',
    portfolio_url: '',
    linkedin_url: '',
    github_url: '',
    skills: [],
    services_offered: '',
    preferred_project_type: '',
    min_budget: '',
    hourly_rate: '',
    availability: '',
    expected_hours: '',

    // Client
    phone: '',
    timezone: '',
    client_type: '',
    company_name: '',
    is_company_public: true,
    industry: '',
    company_size: '',
    website: '',
    company_description: '',
    hiring_services: [],
    project_duration: '',
    freelancers_needed: '',
    preferred_experience_level: '',
    freelancer_location_pref: '',
    communication_pref: '',
    country: DEFAULT_COUNTRY,
    currency: 'INR',
    payment_method: ''
  });

  const [locationSuggestions, setLocationSuggestions] = useState([]);
  const [showLocationSuggestions, setShowLocationSuggestions] = useState(false);
  const [locationTimeout, setLocationTimeout] = useState(null);
  const locationRequestRef = useRef(null);

  const [showTitleSuggestions, setShowTitleSuggestions] = useState(false);
  const [skillInput, setSkillInput] = useState('');
  const [showSkillSuggestions, setShowSkillSuggestions] = useState(false);
  const [serviceInput, setServiceInput] = useState('');
  const [showServiceSuggestions, setShowServiceSuggestions] = useState(false);

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Image size must be less than 5MB');
        return;
      }
      setFormData(prev => ({
        ...prev,
        profile_picture: file,
        profile_picture_preview: URL.createObjectURL(file)
      }));
    }
  };

  const handleLocationChange = (e) => {
    const value = e.target.value;
    setFormData(prev => ({ ...prev, location: value }));
    setShowLocationSuggestions(true);

    if (locationTimeout) {
      clearTimeout(locationTimeout);
    }

    if (!value || value.trim().length < 2) {
      setLocationSuggestions([]);
      return;
    }

    const timeout = setTimeout(async () => {
      locationRequestRef.current?.abort();
      const controller = new AbortController();
      locationRequestRef.current = controller;
      try {
        // Clients pick a country first, so their search is limited to it.
        const countryCode = userRole === 'client' ? findCountryByName(formData.country)?.code : undefined;
        const places = await searchPlaces(value, { countryCode, signal: controller.signal });
        setLocationSuggestions(places);
      } catch (err) {
        if (err.name !== 'AbortError') setLocationSuggestions([]);
      }
    }, 250);

    setLocationTimeout(timeout);
  };

  const selectLocation = (displayName, country) => {
    if (locationTimeout) clearTimeout(locationTimeout);
    setFormData(prev => ({ ...prev, location: displayName, country: country || prev.country }));
    setLocationSuggestions([]);
    setShowLocationSuggestions(false);
  };

  const handleCountryChange = (country) => {
    setFormData(prev => (prev.country === country ? prev : { ...prev, country, location: '' }));
    setLocationSuggestions([]);
  };

  useEffect(() => {
    let mounted = true;
    api.auth.me().then(async (data) => {
      if (!mounted) return;
      if (data && data.role) {
        setUserRole(data.role.toLowerCase());
        
        // 1. If user already completed onboarding, redirect to dashboard directly
        if (data.onboarding_status === 'COMPLETED') {
          if (data.role.toLowerCase() === 'client') {
            window.location.href = '/client/dashboard';
          } else {
            window.location.href = '/freelancer/find-projects';
          }
          return;
        }

        // 2. If NOT_STARTED, initiate onboarding on backend
        if (data.onboarding_status === 'NOT_STARTED') {
          try {
            await api.users.startOnboarding();
          } catch (_) {}
        }

        // 3. Restore persisted progress and prefill form data
        if (data.onboarding_step && data.onboarding_step >= 1) {
          const roleSteps = data.role.toLowerCase() === 'client' ? CLIENT_STEP_COUNT : FREELANCER_STEP_COUNT;
          setStep(Math.min(data.onboarding_step, roleSteps));
        }

        if (data.profile) {
          setFormData(prev => ({
            ...prev,
            profile_picture_preview: data.profile.profile_image || prev.profile_picture_preview,
            location: data.profile.location || '',
            // Freelancer
            title: data.profile.title || '',
            bio: data.profile.bio || '',
            experience_years: data.profile.experience_years ? String(data.profile.experience_years) : '',
            employment_status: data.profile.employment_status || '',
            portfolio_url: data.profile.portfolio_url || '',
            linkedin_url: data.profile.linkedin_url || '',
            github_url: data.profile.github_url || '',
            skills: data.profile.skills || [],
            services_offered: data.profile.services_offered || '',
            preferred_project_type: data.profile.preferred_project_type || '',
            min_budget: data.profile.min_budget ? String(data.profile.min_budget) : '',
            hourly_rate: data.profile.hourly_rate ? String(data.profile.hourly_rate) : '',
            availability: data.profile.availability || '',
            expected_hours: data.profile.expected_hours || '',
            // Client
            phone: data.profile.phone || '',
            timezone: data.profile.timezone || (Intl.DateTimeFormat().resolvedOptions().timeZone || ''),
            client_type: data.profile.client_type || '',
            company_name: data.profile.company_name || '',
            is_company_public: data.profile.is_company_public !== false,
            industry: data.profile.industry || '',
            company_size: data.profile.company_size || '',
            website: data.profile.website || '',
            company_description: data.profile.company_description || '',
            hiring_services: data.profile.services_offered
              ? String(data.profile.services_offered).split(',').map(v => v.trim()).filter(Boolean)
              : [],
            project_duration: data.profile.project_duration || '',
            freelancers_needed: data.profile.freelancers_needed ? String(data.profile.freelancers_needed) : '',
            preferred_experience_level: data.profile.preferred_experience_level || '',
            freelancer_location_pref: data.profile.freelancer_location_pref || '',
            communication_pref: data.profile.communication_pref || '',
            country: findCountryByName(data.profile.country)?.name || DEFAULT_COUNTRY,
            currency: data.profile.currency || 'INR',
            payment_method: data.profile.payment_method || ''
          }));
        }

        setInitialLoading(false);
      }
    }).catch(err => {
      // If not logged in, redirect to login
      window.location.href = '/login';
    });

    return () => {
      mounted = false;
    };
  }, []);

  const getStepData = (currentStep) => {
    if (userRole === 'client') {
      const isIndividual = formData.client_type === 'Individual';
      switch (currentStep) {
        case 1:
          return { client_type: formData.client_type };
        case 2:
          return {
            company_name: isIndividual ? null : formData.company_name.trim(),
            is_company_public: isIndividual ? true : formData.is_company_public,
            industry: formData.industry,
            company_size: isIndividual ? '' : formData.company_size,
            website: normalizeWebsite(formData.website),
            company_description: formData.company_description.trim(),
          };
        case 3:
          return {
            location: formData.location.trim(),
            country: formData.country,
            timezone: formData.timezone,
            phone: formData.phone.trim(),
          };
        case 4:
          return {
            services_offered: formData.hiring_services.join(', '),
            skills: formData.skills,
            preferred_project_type: formData.preferred_project_type,
            min_budget: formData.min_budget ? parseFloat(formData.min_budget) : null,
            currency: formData.currency,
            project_duration: formData.project_duration,
            freelancers_needed: formData.freelancers_needed ? parseInt(formData.freelancers_needed, 10) : null,
          };
        case 5:
          return {
            preferred_experience_level: formData.preferred_experience_level,
            freelancer_location_pref: formData.freelancer_location_pref,
            communication_pref: formData.communication_pref,
          };
        default:
          return {};
      }
    } else {
      switch (currentStep) {
        case 1:
          return { location: formData.location };
        case 2:
          return { title: formData.title, bio: formData.bio };
        case 3:
          return { portfolio_url: formData.portfolio_url, linkedin_url: formData.linkedin_url, github_url: formData.github_url };
        case 4:
          return { skills: formData.skills };
        case 5:
          return { services_offered: formData.services_offered, preferred_project_type: formData.preferred_project_type };
        case 6:
          return {
            min_budget: formData.min_budget ? parseFloat(formData.min_budget) : null,
            hourly_rate: formData.hourly_rate ? parseFloat(formData.hourly_rate) : null,
            availability: formData.availability,
            expected_hours: formData.expected_hours
          };
        case 7:
          return {
            experience_years: formData.experience_years ? parseInt(formData.experience_years, 10) : null,
            employment_status: formData.employment_status
          };
        default:
          return {};
      }
    }
  };

  const validateStep = (currentStep) => {
    if (userRole === 'client') {
      if (currentStep === 1 && !formData.client_type) {
        toast.error('Please choose how you are hiring.');
        return false;
      }
      if (currentStep === 2 && formData.client_type !== 'Individual' && !formData.company_name.trim()) {
        toast.error('Please enter your company name.');
        return false;
      }
      if (currentStep === 3 && !formData.country) {
        toast.error('Please choose your country.');
        return false;
      }
      if (currentStep === 3 && !formData.location.trim()) {
        toast.error('Please enter your city.');
        return false;
      }
      if (currentStep === 3 && formData.phone.trim() && !/^\+?[\d\s()-]{7,20}$/.test(formData.phone.trim())) {
        toast.error('Please enter a valid phone number, or leave it blank.');
        return false;
      }
      if (currentStep === 4 && formData.hiring_services.length === 0) {
        toast.error('Please pick at least one thing you need help with.');
        return false;
      }
      if (currentStep === 4 && formData.min_budget && Number(formData.min_budget) < 0) {
        toast.error('Budget cannot be negative.');
        return false;
      }
    } else {
      if (currentStep === 1 && !formData.location.trim()) {
        toast.error('Please enter your location.');
        return false;
      }
      if (currentStep === 2 && !formData.title.trim()) {
        toast.error('Please enter your professional title.');
        return false;
      }
      if (currentStep === 4 && (!formData.skills || formData.skills.length === 0)) {
        toast.error('Please select at least one skill.');
        return false;
      }
    }
    return true;
  };

  const handleNext = async () => {
    if (savingStep) return;
    if (!validateStep(step)) return;

    setSavingStep(true);
    try {
      // 1. Upload photo if newly selected file
      if (formData.profile_picture instanceof File) {
        await api.users.updateProfile({ profile_picture: formData.profile_picture });
      }

      // 2. Persist step data to backend
      const stepData = getStepData(step);
      await api.users.saveOnboardingStep({ step, ...stepData });

      // 3. Advance to next step only after confirmation
      setStep(prev => Math.min(prev + 1, totalSteps));
    } catch (err) {
      toast.error(err.message || 'Failed to save progress. Please try again.');
    } finally {
      setSavingStep(false);
    }
  };

  const handleBack = () => setStep(prev => Math.max(prev - 1, 1));

  const toggleHiringService = (service) => {
    setFormData(prev => ({
      ...prev,
      hiring_services: prev.hiring_services.includes(service)
        ? prev.hiring_services.filter(s => s !== service)
        : [...prev.hiring_services, service],
    }));
  };

  const addSkill = (skill) => {
    setFormData(prev => (prev.skills.includes(skill) ? prev : { ...prev, skills: [...prev.skills, skill] }));
    setSkillInput('');
    setShowSkillSuggestions(false);
  };

  const removeSkill = (skill) => {
    setFormData(prev => ({ ...prev, skills: prev.skills.filter(s => s !== skill) }));
  };

  const handleSubmit = async () => {
    if (loading || savingStep) return;
    if (!validateStep(step)) return;

    setLoading(true);
    try {
      // 1. Upload photo if newly selected
      if (formData.profile_picture instanceof File) {
        await api.users.updateProfile({ profile_picture: formData.profile_picture });
      }

      // 2. Save final step data
      const finalData = getStepData(step);
      await api.users.saveOnboardingStep({ step, ...finalData });

      // 3. Trigger server-side validation & completion transition
      await api.users.completeOnboarding();

      toast.success(userRole === 'client' ? 'You are all set. Post your first project!' : 'Onboarding complete!');
      setTimeout(() => {
        if (userRole === 'client') {
          window.location.href = '/client/dashboard';
        } else {
          window.location.href = '/freelancer/find-projects';
        }
      }, 800);
    } catch (err) {
      toast.error(err.message || 'Failed to complete profile. Please verify all required fields.');
    } finally {
      setLoading(false);
    }
  };

  // ---------------------------------------------------------
  // TITLES & SUBTITLES
  // ---------------------------------------------------------
  const freelancerTitles = [
    { title: "Basic Details", sub: "What are your basic details?" },
    { title: "Professional Details", sub: "Tell us about what you do." },
    { title: "Online Presence", sub: "Showcase your previous work." },
    { title: "Skills", sub: "What tools and technologies do you use?" },
    { title: "Work Preferences", sub: "What kind of work are you looking for?" },
    { title: "Rates & Availability", sub: "Set your pricing and availability." },
    { title: "Experience", sub: "Almost done! Add your past experience." }
  ];

  const clientTitles = [
    { title: "Account Type", sub: "How are you hiring on the platform?" },
    { title: formData.client_type === 'Individual' ? "Details" : "Company Details", sub: "This appears on your job posts." },
    { title: "Contact Details", sub: "Where you are and how to reach you." },
    { title: "Hiring Needs", sub: "What kind of work will you post?" },
    { title: "Work Preferences", sub: "Last step. Who do you like to work with?" }
  ];

  const currentContent = userRole === 'client' ? clientTitles[step - 1] : freelancerTitles[step - 1];

  // ---------------------------------------------------------
  // RENDER HELPERS
  // ---------------------------------------------------------

  const renderFreelancerSteps = () => {
    switch (step) {
      case 1:
        return (
          <div className="space-y-8">
            <div className="flex justify-center mb-8">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                id="profile-upload"
                onChange={handlePhotoUpload}
              />
              <label
                htmlFor="profile-upload"
                className="h-32 w-32 rounded-full flex flex-col items-center justify-center relative overflow-hidden group cursor-pointer"
              >
                {formData.profile_picture_preview ? (
                  <img src={formData.profile_picture_preview} alt="Profile preview" className="h-full w-full object-cover rounded-full shadow-sm" />
                ) : (
                  <div className="h-full w-full rounded-full border-2 border-dashed border-gray-300 flex flex-col items-center justify-center text-gray-500 hover:border-[#34C759] hover:text-[#34C759] transition-colors">
                    <Camera className="h-6 w-6 mb-1" />
                    <span className="text-[10px] font-semibold">Upload Photo</span>
                  </div>
                )}
              </label>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Where are you located?</label>
              <div className="relative rounded-md shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <MapPin className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="text"
                  value={formData.location}
                  onChange={handleLocationChange}
                  onFocus={() => setShowLocationSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowLocationSuggestions(false), 200)}
                  className="block w-full pl-10 sm:text-sm border-gray-200 rounded-md py-3 border focus:ring-[#34C759] focus:border-[#34C759] text-gray-900 placeholder-gray-400 transition-colors"
                  placeholder="e.g. San Francisco, CA"
                  autoComplete="off"
                />
                {showLocationSuggestions && locationSuggestions.length > 0 && (
                  <ul className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-60 rounded-md py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto focus:outline-none sm:text-sm border border-gray-200">
                    {locationSuggestions.map((place) => (
                      <li
                        key={place.place_id}
                        className="cursor-pointer select-none relative py-2 pl-3 pr-9 hover:bg-[#34C759] hover:text-white text-gray-900"
                        onMouseDown={(e) => {
                          // Select before the input's blur hides the list (a click can be too slow).
                          e.preventDefault();
                          selectLocation(place.display_name);
                        }}
                      >
                        <span className="block truncate">{place.display_name}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        );
      case 2:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Professional Title</label>
              <div className="relative">
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => {
                    setFormData({ ...formData, title: e.target.value });
                    setShowTitleSuggestions(true);
                  }}
                  onFocus={() => setShowTitleSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowTitleSuggestions(false), 200)}
                  className="block w-full sm:text-sm border-gray-200 rounded-md py-3 px-3 border focus:ring-[#34C759] focus:border-[#34C759] text-gray-900 placeholder-gray-400"
                  placeholder="e.g. Full Stack Developer, UI/UX Designer"
                  autoComplete="off"
                />
                {showTitleSuggestions && formData.title && (
                  <ul className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-60 rounded-md py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto focus:outline-none sm:text-sm border border-gray-200">
                    {PROFESSIONAL_TITLES.filter(t => t.toLowerCase().includes(formData.title.toLowerCase())).slice(0, 10).map((title) => (
                      <li
                        key={title}
                        className="cursor-pointer select-none relative py-2 pl-3 pr-9 hover:bg-[#34C759] hover:text-white text-gray-900"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setFormData({ ...formData, title: title });
                          setShowTitleSuggestions(false);
                        }}
                      >
                        <span className="block truncate">{title}</span>
                      </li>
                    ))}
                    {PROFESSIONAL_TITLES.filter(t => t.toLowerCase().includes(formData.title.toLowerCase())).length === 0 && (
                      <li
                        className="cursor-pointer select-none relative py-2 pl-3 pr-9 hover:bg-[#34C759] hover:text-white text-gray-900 italic"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setShowTitleSuggestions(false);
                        }}
                      >
                        <span className="block truncate">Use "{formData.title}"</span>
                      </li>
                    )}
                  </ul>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Short Bio / Introduction</label>
              <textarea
                rows={3}
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                className="block w-full sm:text-sm border-gray-200 rounded-md py-3 px-3 border focus:ring-[#34C759] focus:border-[#34C759] text-gray-900 placeholder-gray-400"
                placeholder="I am a professional..."
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Years of Experience</label>
                <input
                  type="number"
                  value={formData.experience_years}
                  onChange={(e) => setFormData({ ...formData, experience_years: e.target.value })}
                  className="block w-full sm:text-sm border-gray-200 rounded-md py-3 px-3 border focus:ring-[#34C759] focus:border-[#34C759] text-gray-900 placeholder-gray-400"
                  placeholder="e.g. 5"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Employment Status</label>
                <select
                  value={formData.employment_status}
                  onChange={(e) => setFormData({ ...formData, employment_status: e.target.value })}
                  className="block w-full sm:text-sm border-gray-200 rounded-md py-3 px-3 border focus:ring-[#34C759] focus:border-[#34C759] text-gray-900 bg-white"
                >
                  <option value="">Select...</option>
                  <option value="freelancer">Full-time Freelancer</option>
                  <option value="employed">Employed (Moonlighting)</option>
                  <option value="student">Student</option>
                </select>
              </div>
            </div>
          </div>
        );
      case 3:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Portfolio URL</label>
              <input
                type="url"
                value={formData.portfolio_url}
                onChange={(e) => setFormData({ ...formData, portfolio_url: e.target.value })}
                className="block w-full sm:text-sm border-gray-200 rounded-md py-3 px-3 border focus:ring-[#34C759] focus:border-[#34C759] text-gray-900 placeholder-gray-400"
                placeholder="https://yourportfolio.com"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">LinkedIn URL</label>
              <input
                type="url"
                value={formData.linkedin_url}
                onChange={(e) => setFormData({ ...formData, linkedin_url: e.target.value })}
                className="block w-full sm:text-sm border-gray-200 rounded-md py-3 px-3 border focus:ring-[#34C759] focus:border-[#34C759] text-gray-900 placeholder-gray-400"
                placeholder="https://linkedin.com/in/you"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">GitHub / Behance URL</label>
              <input
                type="url"
                value={formData.github_url}
                onChange={(e) => setFormData({ ...formData, github_url: e.target.value })}
                className="block w-full sm:text-sm border-gray-200 rounded-md py-3 px-3 border focus:ring-[#34C759] focus:border-[#34C759] text-gray-900 placeholder-gray-400"
                placeholder="https://github.com/you"
              />
            </div>
          </div>
        );
      case 4:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Your Skills</label>

              <div className="relative">
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => {
                    setSkillInput(e.target.value);
                    setShowSkillSuggestions(true);
                  }}
                  onFocus={() => setShowSkillSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSkillSuggestions(false), 200)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && skillInput.trim()) {
                      e.preventDefault();
                      if (!formData.skills.includes(skillInput.trim())) {
                        setFormData({ ...formData, skills: [...formData.skills, skillInput.trim()] });
                      }
                      setSkillInput('');
                      setShowSkillSuggestions(false);
                    }
                  }}
                  className="block w-full sm:text-sm border-gray-200 rounded-md py-3 px-3 border focus:ring-[#34C759] focus:border-[#34C759] text-gray-900 placeholder-gray-400"
                  placeholder="Type a skill and select or press Enter..."
                  autoComplete="off"
                />
                {showSkillSuggestions && skillInput && (
                  <ul className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-60 rounded-md py-1 text-base ring-1 ring-black ring-opacity-5 overflow-auto focus:outline-none sm:text-sm border border-gray-200">
                    {SKILLS_LIST.filter(s => s.toLowerCase().includes(skillInput.toLowerCase()) && !formData.skills.includes(s)).slice(0, 10).map((skill) => (
                      <li
                        key={skill}
                        className="cursor-pointer select-none relative py-2 pl-3 pr-9 hover:bg-[#34C759] hover:text-white text-gray-900"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          if (!formData.skills.includes(skill)) {
                            setFormData({ ...formData, skills: [...formData.skills, skill] });
                          }
                          setSkillInput('');
                          setShowSkillSuggestions(false);
                        }}
                      >
                        <span className="block truncate">{skill}</span>
                      </li>
                    ))}
                    {SKILLS_LIST.filter(s => s.toLowerCase().includes(skillInput.toLowerCase()) && !formData.skills.includes(s)).length === 0 && (
                      <li
                        className="cursor-pointer select-none relative py-2 pl-3 pr-9 hover:bg-[#34C759] hover:text-white text-gray-900 italic"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          if (!formData.skills.includes(skillInput.trim())) {
                            setFormData({ ...formData, skills: [...formData.skills, skillInput.trim()] });
                          }
                          setSkillInput('');
                          setShowSkillSuggestions(false);
                        }}
                      >
                        <span className="block truncate">Add "{skillInput}"</span>
                      </li>
                    )}
                  </ul>
                )}
              </div>

              <div className="flex flex-wrap gap-2 mt-4">
                {formData.skills.map(skill => (
                  <span key={skill} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F1F3F5] text-gray-700 text-xs font-bold rounded-full">
                    {skill}
                    <button
                      onClick={() => setFormData({ ...formData, skills: formData.skills.filter(s => s !== skill) })}
                      className="hover:text-[#34C759] transition-colors focus:outline-none flex items-center justify-center bg-gray-200 hover:bg-green-100 rounded-full p-0.5"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        );
      case 5:
        return (
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Services Offered</label>
              {(() => {
                const selected = String(formData.services_offered || '')
                  .split(',')
                  .map((v) => v.trim())
                  .filter(Boolean);
                const save = (list) => setFormData((prev) => ({ ...prev, services_offered: list.join(', ') }));
                const add = (raw) => {
                  const v = raw.trim().replace(/,/g, ' ').replace(/\s+/g, ' ');
                  if (v && !selected.some((x) => x.toLowerCase() === v.toLowerCase())) save([...selected, v]);
                  setServiceInput('');
                };
                const q = serviceInput.trim().toLowerCase();
                const matches = SERVICES.filter(
                  (sv) => !selected.includes(sv) && (!q || sv.toLowerCase().includes(q))
                ).slice(0, q ? 10 : 8);
                const exact = SERVICES.some((sv) => sv.toLowerCase() === q) || selected.some((x) => x.toLowerCase() === q);
                return (
                  <>
                    <div className="relative">
                      <input
                        type="text"
                        value={serviceInput}
                        onChange={(e) => {
                          setServiceInput(e.target.value);
                          setShowServiceSuggestions(true);
                        }}
                        onFocus={() => setShowServiceSuggestions(true)}
                        onBlur={() => setTimeout(() => setShowServiceSuggestions(false), 150)}
                        onKeyDown={(e) => {
                          if ((e.key === 'Enter' || e.key === ',') && serviceInput.trim()) {
                            e.preventDefault();
                            add(matches.length && !exact && q ? matches[0] : serviceInput);
                          } else if (e.key === 'Backspace' && !serviceInput && selected.length) {
                            save(selected.slice(0, -1));
                          }
                        }}
                        className="block w-full sm:text-sm border-gray-200 rounded-md py-3 px-3 border focus:ring-[#34C759] focus:border-[#34C759] text-gray-900 placeholder-gray-400"
                        placeholder={selected.length ? 'Add another service…' : 'Search services, e.g. UI/UX Design'}
                        autoComplete="off"
                      />
                      {showServiceSuggestions && (matches.length > 0 || (q && !exact)) && (
                        <ul className="absolute z-10 mt-1 w-full bg-white shadow-lg max-h-60 rounded-md py-1 overflow-auto border border-gray-200 sm:text-sm">
                          {!q && (
                            <li className="px-3 pt-1.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                              Popular services
                            </li>
                          )}
                          {matches.map((sv) => (
                            <li
                              key={sv}
                              className="cursor-pointer select-none py-2 px-3 hover:bg-[#34C759] hover:text-white text-gray-900"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                add(sv);
                              }}
                            >
                              {sv}
                            </li>
                          ))}
                          {q && !exact && (
                            <li
                              className="cursor-pointer select-none py-2 px-3 hover:bg-[#34C759] hover:text-white text-gray-700 border-t border-gray-100"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                add(serviceInput);
                              }}
                            >
                              + Add &ldquo;{serviceInput.trim()}&rdquo;
                            </li>
                          )}
                        </ul>
                      )}
                    </div>
                    {selected.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-4">
                        {selected.map((sv) => (
                          <span
                            key={sv}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F1F3F5] text-gray-700 text-xs font-bold rounded-full"
                          >
                            {sv}
                            <button
                              type="button"
                              aria-label={`Remove ${sv}`}
                              onClick={() => save(selected.filter((x) => x !== sv))}
                              className="hover:text-[#34C759] transition-colors focus:outline-none flex items-center justify-center bg-gray-200 hover:bg-green-100 rounded-full p-0.5"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Preferred Project Type</label>
              <select
                value={formData.preferred_project_type}
                onChange={(e) => setFormData({ ...formData, preferred_project_type: e.target.value })}
                className="block w-full sm:text-sm border-gray-200 rounded-md py-3 px-3 border focus:ring-[#34C759] focus:border-[#34C759] text-gray-900 bg-white"
              >
                <option value="">Select...</option>
                <option value="fixed">Fixed Price</option>
                <option value="hourly">Hourly</option>
                <option value="both">Both</option>
              </select>
            </div>
          </div>
        );
      case 6:
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Hourly Rate (₹)</label>
                <input
                  type="number"
                  value={formData.hourly_rate}
                  onChange={(e) => setFormData({ ...formData, hourly_rate: e.target.value })}
                  className="block w-full sm:text-sm border-gray-200 rounded-md py-3 px-3 border focus:ring-[#34C759] focus:border-[#34C759] text-gray-900 placeholder-gray-400"
                  placeholder="e.g. 50"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Min. Budget (₹)</label>
                <input
                  type="number"
                  value={formData.min_budget}
                  onChange={(e) => setFormData({ ...formData, min_budget: e.target.value })}
                  className="block w-full sm:text-sm border-gray-200 rounded-md py-3 px-3 border focus:ring-[#34C759] focus:border-[#34C759] text-gray-900 placeholder-gray-400"
                  placeholder="e.g. 1000"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Availability</label>
              <select
                value={formData.availability}
                onChange={(e) => setFormData({ ...formData, availability: e.target.value })}
                className="block w-full sm:text-sm border-gray-200 rounded-md py-3 px-3 border focus:ring-[#34C759] focus:border-[#34C759] text-gray-900 bg-white"
              >
                <option value="">Select...</option>
                <option value="now">Available Now</option>
                <option value="part">Part-time</option>
                <option value="full">Full-time</option>
              </select>
            </div>
          </div>
        );
      case 7:
        return (
          <div className="space-y-6">
            <div className="border border-gray-200 rounded-lg p-6 text-center bg-gray-50">
              <p className="text-sm text-gray-500 mb-4">You can add your past projects and experience from your dashboard later.</p>
              <Check className="mx-auto h-12 w-12 text-[#34C759] mb-4" />
              <h3 className="text-lg font-bold text-gray-900">Ready to complete setup?</h3>
            </div>
          </div>
        );
    }
  };

  const renderClientSteps = () => {
    const isIndividual = formData.client_type === 'Individual';

    switch (step) {
      case 1:
        return (
          <div className="space-y-3">
            {CLIENT_TYPES.map(({ id, label, desc }) => {
              const selected = formData.client_type === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFormData({ ...formData, client_type: id })}
                  className={`w-full text-left px-4 py-3.5 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                    selected ? 'border-[#34C759] bg-green-50' : 'border-gray-200 hover:border-gray-300 bg-white'
                  }`}
                >
                  <span>
                    <span className="block text-sm font-semibold text-gray-900">{label}</span>
                    <span className="block text-[12.5px] text-gray-500 mt-0.5">{desc}</span>
                  </span>
                  <span className={`h-5 w-5 shrink-0 rounded-full border flex items-center justify-center ${selected ? 'border-[#34C759] bg-[#34C759]' : 'border-gray-300'}`}>
                    {selected && <Check className="h-3 w-3 text-white" />}
                  </span>
                </button>
              );
            })}
          </div>
        );

      case 2:
        return (
          <div className="space-y-5">
            {!isIndividual && (
              <div>
                <FieldLabel required>Company name</FieldLabel>
                <input
                  type="text"
                  value={formData.company_name}
                  onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                  placeholder="e.g. Acme Technologies"
                  className={INPUT_CLS}
                />
                <label className="flex items-center gap-2 mt-2.5 text-xs text-gray-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={!formData.is_company_public}
                    onChange={(e) => setFormData({ ...formData, is_company_public: !e.target.checked })}
                    className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  Keep the company name hidden on public job posts
                </label>
              </div>
            )}

            <div className={`grid grid-cols-1 ${isIndividual ? '' : 'sm:grid-cols-2'} gap-4`}>
              <div>
                <FieldLabel>Industry</FieldLabel>
                <select
                  value={formData.industry}
                  onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                  className={`${INPUT_CLS} bg-white`}
                >
                  <option value="">Select an industry</option>
                  {INDUSTRIES.map(i => <option key={i} value={i}>{i}</option>)}
                </select>
              </div>
              {!isIndividual && (
                <div>
                  <FieldLabel>Team size</FieldLabel>
                  <select
                    value={formData.company_size}
                    onChange={(e) => setFormData({ ...formData, company_size: e.target.value })}
                    className={`${INPUT_CLS} bg-white`}
                  >
                    <option value="">Select a size</option>
                    {COMPANY_SIZES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </div>
              )}
            </div>

            <div>
              <FieldLabel hint="Optional">Website</FieldLabel>
              <input
                type="text"
                inputMode="url"
                value={formData.website}
                onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                className={INPUT_CLS}
                placeholder="acme.com"
              />
            </div>

            <div>
              <FieldLabel hint="Optional">{isIndividual ? 'About you' : 'What does your company do?'}</FieldLabel>
              <textarea
                rows={3}
                maxLength={500}
                value={formData.company_description}
                onChange={(e) => setFormData({ ...formData, company_description: e.target.value })}
                className={`${INPUT_CLS} resize-none`}
                placeholder={isIndividual
                  ? 'A line or two about you and what you are building.'
                  : 'A short description freelancers will see on your job posts.'}
              />
              <p className="mt-1 text-right text-[11px] text-gray-400">{formData.company_description.length}/500</p>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <input type="file" accept="image/*" className="hidden" id="profile-upload" onChange={handlePhotoUpload} />
              <label
                htmlFor="profile-upload"
                className="h-20 w-20 shrink-0 rounded-full overflow-hidden cursor-pointer"
              >
                {formData.profile_picture_preview ? (
                  <img src={formData.profile_picture_preview} alt="Profile preview" className="h-full w-full object-cover" />
                ) : (
                  <span className="h-full w-full rounded-full border-2 border-dashed border-gray-300 flex items-center justify-center text-gray-400 hover:border-[#34C759] hover:text-[#34C759] transition-colors">
                    <Camera className="h-6 w-6" />
                  </span>
                )}
              </label>
              <div>
                <p className="text-sm font-semibold text-gray-900">{isIndividual ? 'Profile photo' : 'Company logo'}</p>
                <p className="text-[12.5px] text-gray-500">Optional. PNG or JPG, up to 5 MB.</p>
              </div>
            </div>

            <div>
              <FieldLabel required>Country</FieldLabel>
              <CountrySelect value={formData.country} onChange={handleCountryChange} />
            </div>

            <div>
              <FieldLabel required>City</FieldLabel>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <MapPin className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="text"
                  value={formData.location}
                  onChange={handleLocationChange}
                  onFocus={() => setShowLocationSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowLocationSuggestions(false), 200)}
                  className={`${INPUT_CLS} pl-10`}
                  placeholder={formData.country ? `Search cities in ${formData.country}` : 'Start typing your city'}
                  autoComplete="off"
                />
                {showLocationSuggestions && locationSuggestions.length > 0 && (
                  <ul className="absolute z-20 mt-1 w-full bg-white shadow-lg max-h-64 rounded-md py-1 overflow-auto border border-gray-200">
                    {locationSuggestions.map((place) => (
                      <li
                        key={place.place_id}
                        className="flex items-start gap-2.5 cursor-pointer select-none py-2 px-3 hover:bg-green-50"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          selectLocation(place.display_name, place.country);
                        }}
                      >
                        <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-gray-400" />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-gray-900 truncate">{place.name}</span>
                          <span className="block text-[12px] text-gray-500 truncate">{place.display_name}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel>Time zone</FieldLabel>
                <select
                  value={formData.timezone}
                  onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
                  className={`${INPUT_CLS} bg-white`}
                >
                  <option value="">Select a time zone</option>
                  {TIME_ZONES.map(tz => <option key={tz} value={tz}>{tz.replace(/_/g, ' ')}</option>)}
                </select>
              </div>
              <div>
                <FieldLabel hint="Optional">Phone</FieldLabel>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className={INPUT_CLS}
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>
          </div>
        );

      case 4:
        return (
          <div className="space-y-6">
            <div>
              <FieldLabel required>What do you need help with?</FieldLabel>
              <p className="text-[12.5px] text-gray-500 -mt-1 mb-3">Pick all that apply.</p>
              <div className="flex flex-wrap gap-2">
                {HIRING_SERVICES.map(service => {
                  const selected = formData.hiring_services.includes(service);
                  return (
                    <button
                      key={service}
                      type="button"
                      onClick={() => toggleHiringService(service)}
                      className={`px-3.5 py-2 rounded-full border text-[13px] font-medium transition-colors ${
                        selected ? 'border-[#34C759] bg-green-50 text-gray-900' : 'border-gray-200 text-gray-600 hover:border-gray-300'
                      }`}
                    >
                      {selected && <Check className="inline h-3.5 w-3.5 mr-1 -mt-0.5 text-[#34C759]" />}
                      {service}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <FieldLabel hint="Optional">Skills you usually hire for</FieldLabel>
              <div className="relative">
                <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-md border border-gray-200 focus-within:border-[#34C759]">
                  {formData.skills.map(skill => (
                    <span key={skill} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5F7F8] text-[12.5px] text-gray-800">
                      {skill}
                      <button type="button" onClick={() => removeSkill(skill)} className="text-gray-400 hover:text-gray-700" aria-label={`Remove ${skill}`}>
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={skillInput}
                    onChange={(e) => { setSkillInput(e.target.value); setShowSkillSuggestions(true); }}
                    onFocus={() => setShowSkillSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSkillSuggestions(false), 200)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && skillInput.trim()) {
                        e.preventDefault();
                        addSkill(skillInput.trim());
                      }
                    }}
                    placeholder={formData.skills.length ? 'Add another' : 'e.g. React, Figma, SEO'}
                    className="flex-1 min-w-[120px] py-1 text-sm outline-none text-gray-900 placeholder-gray-400"
                  />
                </div>
                {showSkillSuggestions && skillInput.trim() && (
                  <ul className="absolute z-20 mt-1 w-full bg-white shadow-lg max-h-48 rounded-md py-1 overflow-auto text-sm border border-gray-200">
                    {SKILLS_LIST
                      .filter(s => s.toLowerCase().includes(skillInput.toLowerCase()) && !formData.skills.includes(s))
                      .slice(0, 6)
                      .map(s => (
                        <li key={s} onMouseDown={() => addSkill(s)} className="cursor-pointer py-2 px-3 hover:bg-[#34C759] hover:text-white text-gray-900">
                          {s}
                        </li>
                      ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel>How do you usually pay?</FieldLabel>
                <div className="grid grid-cols-2 gap-2">
                  {['Fixed price', 'Hourly'].map(type => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setFormData({ ...formData, preferred_project_type: type })}
                      className={`py-2.5 rounded-md border text-[13px] font-medium transition-colors ${
                        formData.preferred_project_type === type ? 'border-[#34C759] bg-green-50 text-gray-900' : 'border-gray-200 text-gray-600 hover:border-gray-300'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <FieldLabel hint="Optional">
                  {formData.preferred_project_type === 'Hourly' ? 'Typical hourly budget' : 'Typical project budget'}
                </FieldLabel>
                <div className="flex">
                  <select
                    value={formData.currency}
                    onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                    className="rounded-l-md border border-r-0 border-gray-200 bg-[#F5F7F8] px-2 text-sm text-gray-700"
                    aria-label="Currency"
                  >
                    {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <input
                    type="number"
                    min="0"
                    value={formData.min_budget}
                    onChange={(e) => setFormData({ ...formData, min_budget: e.target.value })}
                    className={`${INPUT_CLS} rounded-l-none`}
                    placeholder={formData.preferred_project_type === 'Hourly' ? '25' : '1000'}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel>Typical project length</FieldLabel>
                <select
                  value={formData.project_duration}
                  onChange={(e) => setFormData({ ...formData, project_duration: e.target.value })}
                  className={`${INPUT_CLS} bg-white`}
                >
                  <option value="">Select a length</option>
                  {PROJECT_DURATIONS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <FieldLabel>Freelancers per project</FieldLabel>
                <select
                  value={formData.freelancers_needed}
                  onChange={(e) => setFormData({ ...formData, freelancers_needed: e.target.value })}
                  className={`${INPUT_CLS} bg-white`}
                >
                  <option value="">Select</option>
                  <option value="1">Just one</option>
                  <option value="2">2</option>
                  <option value="3">3</option>
                  <option value="5">4 or more</option>
                </select>
              </div>
            </div>
          </div>
        );

      case 5:
        return (
          <div className="space-y-6">
            <div>
              <FieldLabel>Experience level you look for</FieldLabel>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {EXPERIENCE_LEVELS.map(({ id, desc }) => {
                  const selected = formData.preferred_experience_level === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFormData({ ...formData, preferred_experience_level: id })}
                      className={`text-left px-3.5 py-3 rounded-xl border transition-colors ${
                        selected ? 'border-[#34C759] bg-green-50' : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <span className="block text-sm font-semibold text-gray-900">{id}</span>
                      <span className="block text-[12px] text-gray-500 mt-0.5">{desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <ChoiceRow
              label="Where can freelancers be based?"
              options={LOCATION_PREFS}
              value={formData.freelancer_location_pref}
              onChange={(v) => setFormData({ ...formData, freelancer_location_pref: v })}
            />

            <ChoiceRow
              label="How do you prefer to communicate?"
              options={COMMUNICATION_PREFS}
              value={formData.communication_pref}
              onChange={(v) => setFormData({ ...formData, communication_pref: v })}
            />

            <p className="text-[12.5px] text-gray-500">
              You can change any of this later in Settings. Payment details are added when you fund your first milestone.
            </p>
          </div>
        );

      default:
        return null;
    }
  };

  const percentage = Math.round((step / totalSteps) * 100);

  if (initialLoading) {
    return (
      <SkeletonRegion label="Restoring your onboarding progress" className="min-h-screen w-full bg-white">
        <div className="max-w-2xl mx-auto px-6 py-12 space-y-8">
          <div className="space-y-3">
            <Skeleton className="h-2 w-full rounded-full" />
            <Skeleton className="h-3 w-24" />
          </div>
          <div className="space-y-3">
            <Skeleton className="h-7 w-2/3" />
            <Skeleton className="h-3.5 w-1/2" />
          </div>
          <FormSkeleton sections={1} fields={4} />
        </div>
      </SkeletonRegion>
    );
  }

  return (
    <AuthShell imageSrc="/login/signup_img.jpg" align="top">
      <div className="w-full max-w-lg min-h-[calc(100vh-1px)] md:min-h-screen flex flex-col">
        {/* Header */}
        <div className="pt-6 md:pt-12 pb-5 bg-white">
          <p className="text-[12.5px] font-medium text-gray-500 mb-1">
            Step {step} of {totalSteps}
          </p>
          <h1 className="text-2xl sm:text-3xl font-medium text-gray-900 mb-2 flex items-center min-h-10 overflow-hidden">
            <span className="mr-2">Your</span>
            <AnimatePresence mode="wait">
              <motion.span
                key={currentContent.title}
                initial={{ y: 30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -30, opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="inline-block"
              >
                {currentContent.title}
              </motion.span>
            </AnimatePresence>
          </h1>
          <p className="text-sm text-gray-500 mb-5">{currentContent.sub}</p>

          <div className="flex items-center gap-4">
            <div className="w-full h-1.5 bg-[#E5E7EB] rounded-full overflow-hidden flex-1 relative">
              <motion.div
                className="absolute top-0 left-0 h-full bg-[#34C759] rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${percentage}%` }}
                transition={{ type: 'spring', stiffness: 100, damping: 12 }}
              />
            </div>
            <div className="text-sm font-bold text-gray-900 w-10 text-left shrink-0">{percentage}%</div>
          </div>
        </div>

        {/* Step content */}
        <div className="flex-1 py-4">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${userRole}-${step}`}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
            >
              {userRole === 'client' ? renderClientSteps() : renderFreelancerSteps()}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Navigation */}
        <div className="sticky bottom-0 bg-white border-t border-gray-100 py-4 md:py-6 flex items-center justify-between">
          {step > 1 ? (
            <button
              type="button"
              onClick={handleBack}
              disabled={savingStep || loading}
              className="text-sm font-semibold text-gray-500 hover:text-gray-900 transition-colors disabled:opacity-50"
            >
              Back
            </button>
          ) : <div />}

          {step < totalSteps ? (
            <button
              type="button"
              onClick={handleNext}
              disabled={savingStep || loading}
              className="flex items-center gap-2 px-6 py-2.5 bg-[#34C759] hover:bg-[#2EB350] text-white rounded-md text-sm font-semibold transition-colors disabled:opacity-50"
            >
              {savingStep ? 'Saving...' : 'Next'} <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading || savingStep}
              className="flex items-center gap-2 px-6 py-2.5 bg-[#34C759] hover:bg-[#2EB350] text-white rounded-md text-sm font-semibold transition-colors disabled:opacity-50"
            >
              {loading ? 'Finishing...' : userRole === 'client' ? 'Finish and go to dashboard' : 'Complete Profile'} <Check className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </AuthShell>
  );
}
