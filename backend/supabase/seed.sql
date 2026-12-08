-- Sample / not verified seed data for Career Poth
-- Never present invented opportunities as real verified jobs.

INSERT INTO public.feature_flags (key, enabled) VALUES
  ('ai_mentor_llm', true),
  ('micro_internships', true),
  ('pwa_offline', true),
  ('community_opps', true)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.opportunities (title_bn, title_en, division, track, mode, pay_type, source_label, is_sample, is_verified, moderation_status) VALUES
  ('স্থানীয় চায়ের দোকানের জন্য মেনু ডিজাইন (নমুনা)', 'Local tea stall menu design (Sample)', 'Rangpur', 'design', 'remote', 'stipend', 'Sample / not verified', true, false, 'approved'),
  ('ইউনিয়ন ডিজিটাল সেন্টারে ডেটা এন্ট্রি সহায়তা (নমুনা)', 'UDC data entry assistant (Sample)', 'Khulna', 'freelance', 'onsite', 'paid', 'Sample / not verified', true, false, 'approved'),
  ('ক্ষুদ্র বুটিক পেজের ফেসবুক পোস্ট তৈরি (নমুনা)', 'Small boutique social post creation (Sample)', 'Dhaka', 'dm', 'remote', 'paid', 'Sample / not verified', true, false, 'approved'),
  ('স্থানীয় দোকানের এক পাতার ওয়েবসাইট (নমুনা)', 'One-page website for local shop (Sample)', 'Chattogram', 'web', 'remote', 'stipend', 'Sample / not verified', true, false, 'approved'),
  ('টেইলারিং ও ফ্যাশন কাটিং সহায়ক (নমুনা)', 'Tailoring & pattern cutting helper (Sample)', 'Barishal', 'garment', 'onsite', 'stipend', 'Sample / not verified', true, false, 'approved'),
  ('মোবাইল সার্ভিসিং শিক্ষানবিশ (নমুনা)', 'Mobile servicing apprentice (Sample)', 'Rajshahi', 'repair', 'onsite', 'unpaid', 'Sample / not verified', true, false, 'approved');
