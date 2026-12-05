import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'WorkOS — 차분한 AI 비서실',
    short_name: 'WorkOS',
    description: '총괄 비서와 4명의 전문 비서가 업무를 분배하고 마음을 정돈해 주는 개인용 WorkOS',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#F6F4EF',
    theme_color: '#2F4338',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'maskable',
      },
    ],
  };
}
