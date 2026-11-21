import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // รูปจากมือถือใหญ่เกินค่าเริ่มต้น 1 MB ของ Server Actions (SA_BLUEPRINT ADR-5)
  experimental: { serverActions: { bodySizeLimit: '12mb' } },
  // เปิด dev server จากมือถือในวง Wi-Fi เดียวกัน (Next 15.2+ บล็อก /_next/* จาก origin อื่นตอน dev)
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.16.*.*'],
  serverExternalPackages: ['sharp', 'heic-convert'],
};

export default nextConfig;
