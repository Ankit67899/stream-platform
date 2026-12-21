import React from 'react'

// Shared page-width container. Pages import this from "../components/layout".
export const Container = ({ children, className = '' }) => (
  <div className={`mx-auto w-full max-w-[1600px] px-6 ${className}`}>{children}</div>
)

export default Container
