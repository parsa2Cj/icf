import type { Dream, Profession } from '../types/game';

export const PROFESSIONS: Profession[] = [
  {
    id: 'teacher',
    title: 'معلم',
    isSelfEmployed: false,
    salary: 18,
    startingCash: 18,
    baseLivingExpense: 8,
    rentExpense: 5,
    costPerChild: 2,
    initialLiabilities: [
      {
        id: 'init-teacher-loan',
        title: 'وام ضروری فرهنگیان',
        balance: 15,
        monthlyPayment: 1.5,
      },
    ],
  },
  {
    id: 'office-worker',
    title: 'کارمند اداری',
    isSelfEmployed: false,
    salary: 22,
    startingCash: 15,
    baseLivingExpense: 10,
    rentExpense: 6,
    costPerChild: 2.5,
    initialLiabilities: [
      {
        id: 'init-office-loan',
        title: 'وام خرید کالا و اقساط',
        balance: 20,
        monthlyPayment: 2,
      },
    ],
  },
  {
    id: 'snapp-driver',
    title: 'راننده اسنپ',
    isSelfEmployed: true,
    salary: 28,
    startingCash: 12,
    baseLivingExpense: 17,
    rentExpense: 5,
    costPerChild: 2,
    initialLiabilities: [
      {
        id: 'init-snapp-loan',
        title: 'اقساط خودرو',
        balance: 30,
        monthlyPayment: 3,
      },
    ],
  },
  {
    id: 'developer',
    title: 'برنامه‌نویس',
    isSelfEmployed: false,
    salary: 45,
    startingCash: 35,
    baseLivingExpense: 14,
    rentExpense: 10,
    costPerChild: 4,
    initialLiabilities: [
      {
        id: 'init-dev-loan',
        title: 'اقساط خودرو و تجهیزات',
        balance: 50,
        monthlyPayment: 5,
      },
    ],
  },
  {
    id: 'shopkeeper',
    title: 'مغازه‌دار',
    isSelfEmployed: true,
    salary: 55,
    startingCash: 50,
    baseLivingExpense: 16,
    rentExpense: 18,
    costPerChild: 4.5,
    initialLiabilities: [
      {
        id: 'init-shop-loan',
        title: 'وام سرمایه در گردش و چک‌ها',
        balance: 90,
        monthlyPayment: 9,
      },
    ],
  },
  {
    id: 'doctor',
    title: 'پزشک',
    isSelfEmployed: true,
    salary: 90,
    startingCash: 40,
    baseLivingExpense: 25,
    rentExpense: 25,
    costPerChild: 7,
    initialLiabilities: [
      {
        id: 'init-doctor-loan',
        title: 'وام تجهیز مطب و خودروی لوکس',
        balance: 220,
        monthlyPayment: 22,
      },
    ],
  },
];

export const DREAMS: Dream[] = [
  {
    id: 'free-school',
    title: 'تأسیس مدرسه رایگان و هوشمند',
    description: 'ساخت یک مدرسه مدرن و رایگان برای دانش‌آموزان مناطق کم‌برخوردار.',
    cost: 1500,
    icon: '🏫',
  },
  {
    id: 'world-tour',
    title: 'سفر یک‌ساله دور دنیا',
    description: 'سفر بدون دغدغه مالی به ۵ قاره جهان همراه با خانواده.',
    cost: 1200,
    icon: '✈️',
  },
  {
    id: 'coastal-villa',
    title: 'ویلای لوکس ساحلی در شمال',
    description: 'مالکیت یک ویلای مدرن لب دریا با باغ اختصاصی و اسکله.',
    cost: 1800,
    icon: '🏖️',
  },
  {
    id: 'tech-foundation',
    title: 'بنیاد حمایت از استارتاپ‌های جوان',
    description: 'راه‌اندازی صندوق سرمایه‌گذاری جسورانه برای کارآفرینان ایرانی.',
    cost: 2000,
    icon: '🚀',
  },
  {
    id: 'eco-resort',
    title: 'اقامتگاه بوم‌گردی و باغ ارگانیک',
    description: 'ساخت یک دهکده آرامش و بوم‌گردی در کوهپایه‌های ایران.',
    cost: 1400,
    icon: '🌿',
  },
];

export const PLAYER_COLORS = [
  '#10b981', // emerald
  '#f59e0b', // amber
  '#38bdf8', // sky
  '#f43f5e', // rose
];
