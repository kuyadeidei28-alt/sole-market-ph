"use client";

import Link from "next/link";

export default function AboutPage() {
  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" href="/" aria-label="Sole Market PH home">
            <img className="brand-mark-image" src="/sole-market-logo.svg" alt="Sole Market PH logo" />
            <span>SOLE MARKET <b>PH</b></span>
          </Link>
          <nav className="main-nav" aria-label="Main navigation">
            <Link href="/">Marketplace</Link>
            <Link href="/community">Community</Link>
            <Link className="nav-active" href="/about">About Us</Link>
          </nav>
          <div className="header-actions">
            <Link className="login-link" href="/login">Seller Login</Link>
            <Link className="btn" href="/seller">+ Post a Product</Link>
          </div>
        </div>
      </header>

      <main className="about-premium">
        <section className="about-hero">
          <div className="hero-photo" aria-hidden="true" />
          <div className="hero-overlay" aria-hidden="true" />
          <div className="hero-content">
            <span className="hero-kicker">WHO WE ARE</span>
            <h1>Built on Trust.<br />Driven by <em>Authenticity.</em></h1>
            <p>Making it easier for the Filipino sneaker community to connect.</p>
            <div className="hero-pills">
              <span><b className="pill-icon">âœ“</b> Trusted Sellers</span>
    ¶»§q«^