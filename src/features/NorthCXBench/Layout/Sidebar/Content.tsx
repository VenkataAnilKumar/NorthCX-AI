'use client';

import { memo } from 'react';

import SideBarLayout from '@/features/NavPanel/SideBarLayout';
import Body from '@/features/NorthCXBench/Layout/Sidebar/Body';
import Header from '@/features/NorthCXBench/Layout/Sidebar/Header';

const Content = memo(() => <SideBarLayout body={<Body />} header={<Header />} />);

export default Content;
