"use client";

import { useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Mail, Phone, Send, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { API_URL, DOWNLOAD_URL } from "@/lib/site";

const downloadUrl = DOWNLOAD_URL;

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0 },
};

const stagger = {
  visible: { transition: { staggerChildren: 0.1 } },
};

const contactInfo = [
  {
    icon: Mail,
    title: "Email",
    detail: "support@easypos.co.zw",
    href: "mailto:support@easypos.co.zw",
  },
  {
    icon: Phone,
    title: "Phone",
    detail: "+263 77 000 0000",
    href: "tel:+2637700000000",
  },
];

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });

  return (
    <div className="overflow-hidden">
      {/* ── Hero ─────────────────────────────────────────── */}
      {/* Hero */}
      <section className="bg-secondary/30">
        <div className="mx-auto max-w-7xl px-4 py-20 text-center sm:px-6 sm:py-28 lg:px-8">
          <motion.div
            initial="hidden"
            animate="visible"
            variants={stagger}
            className="mx-auto max-w-2xl"
          >
            <motion.span
              className="inline-block rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"
              variants={fadeUp}
            >
              Let's Connect
            </motion.span>
            <motion.h1
              className="mt-4 text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl"
              variants={fadeUp}
              transition={{ duration: 0.5 }}
            >
              Have Questions? <span className="text-primary">I'd Love to Hear</span> From You
            </motion.h1>
            <motion.p
              className="mt-6 text-lg text-muted-foreground"
              variants={fadeUp}
              transition={{ duration: 0.5, delay: 0.1 }}
            >
              Whether you&apos;re curious about EasyPOS, have a feature request, found a bug, or just want to chat about your business—reach out. I read every message personally.
            </motion.p>
          </motion.div>
        </div>
      </section>

      {/* Contact form + info */}
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="grid gap-16 lg:grid-cols-2">
            {/* Form */}
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-80px" }}
              variants={stagger}
            >
              <motion.h2
                className="text-2xl font-bold text-foreground"
                variants={fadeUp}
                transition={{ duration: 0.5 }}
              >
                Send me a message
              </motion.h2>
              <motion.p
                className="mt-2 text-sm text-muted-foreground"
                variants={fadeUp}
                transition={{ duration: 0.5, delay: 0.05 }}
              >
                Feedback? Questions? A bug to report? Type it out and I'll get back to you within 24 hours.
              </motion.p>

              {submitted ? (
                <motion.div
                  className="mt-8 rounded-xl border border-primary/20 bg-primary/5 p-8 text-center"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                    <Send className="h-5 w-5 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground">
                    Message sent!
                  </h3>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Thanks for reaching out. I'll read your message and get back to you soon.
                  </p>
                </motion.div>
              ) : (
                <motion.form
                  className="mt-8 space-y-5"
                  variants={fadeUp}
                  transition={{ duration: 0.5, delay: 0.1 }}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setLoading(true);
                    try {
                      const response = await fetch(`${API_URL}/api/contact`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(formData),
                      });
                      if (response.ok) {
                        setSubmitted(true);
                      } else {
                        const body = await response.json().catch(() => null);
                        alert(body?.error ?? "Failed to send message. Please try again.");
                      }
                    } catch (error) {
                      alert("Error sending message. Please try again.");
                    } finally {
                      setLoading(false);
                    }
                  }}
                >
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="name">Name</Label>
                      <Input
                        id="name"
                        placeholder="Your name"
                        value={formData.name}
                        onChange={(e) =>
                          setFormData({ ...formData, name: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder="you@example.com"
                        value={formData.email}
                        onChange={(e) =>
                          setFormData({ ...formData, email: e.target.value })
                        }
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="subject">Subject</Label>
                    <Input
                      id="subject"
                      placeholder="What is this about?"
                      value={formData.subject}
                      onChange={(e) =>
                        setFormData({ ...formData, subject: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="message">Message</Label>
                    <Textarea
                      id="message"
                      placeholder="Tell us more..."
                      rows={5}
                      value={formData.message}
                      onChange={(e) =>
                        setFormData({ ...formData, message: e.target.value })
                      }
                      required
                    />
                  </div>
                  <Button type="submit" size="lg" disabled={loading}>
                    <Send className="mr-2 h-4 w-4" />
                    {loading ? "Sending..." : "Send Message"}
                  </Button>
                </motion.form>
              )}
            </motion.div>

            {/* Contact info + app screenshot */}
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-80px" }}
              variants={stagger}
            >
              <motion.h2
                className="text-2xl font-bold text-foreground"
                variants={fadeUp}
                transition={{ duration: 0.5 }}
              >
                Get in touch
              </motion.h2>
              <motion.p
                className="mt-2 text-sm text-muted-foreground"
                variants={fadeUp}
                transition={{ duration: 0.5, delay: 0.05 }}
              >
                Connect via email, phone, or jump on a quick call.
              </motion.p>

              <motion.div
                className="mt-8 space-y-4"
                variants={fadeUp}
                transition={{ duration: 0.5, delay: 0.1 }}
              >
                {contactInfo.map((info) => (
                  <a
                    key={info.title}
                    href={info.href}
                    className="flex items-start gap-4 rounded-2xl border border-border bg-secondary/30 p-4 transition-shadow hover:shadow-md"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                      <info.icon className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {info.title}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {info.detail}
                      </p>
                    </div>
                  </a>
                ))}
              </motion.div>

              {/* App screenshot */}
              <motion.div
                className="mt-8 overflow-hidden rounded-3xl border border-border bg-white shadow-sm"
                variants={fadeUp}
                transition={{ duration: 0.5, delay: 0.2 }}
              >
                <div className="flex aspect-[4/3] items-center justify-center overflow-hidden bg-gradient-to-br from-primary/5 to-primary/10 p-4">
                  <div className="relative h-full w-full max-w-[240px]">
                    <Image
                      src="/screenshots/dashboard/sales-list.jpg"
                      alt="EasyPOS dashboard showing sales and business metrics"
                      fill
                      className="object-cover object-top rounded-2xl"
                    />
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── Download CTA ──────────────────────────────────── */}
      {/* Download CTA */}
      <section className="bg-primary">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <motion.div
            className="mx-auto max-w-2xl text-center"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-80px" }}
            variants={stagger}
          >
            <motion.h2
              className="text-3xl font-extrabold text-white"
              variants={fadeUp}
              transition={{ duration: 0.5 }}
            >
              Still on the fence?
            </motion.h2>
            <motion.p
              className="mt-4 text-base text-white/80"
              variants={fadeUp}
              transition={{ duration: 0.5, delay: 0.1 }}
            >
              Download EasyPOS free for 3 days. No commitments, no credit card required.
            </motion.p>
            <motion.div
              className="mt-8"
              variants={fadeUp}
              transition={{ duration: 0.5, delay: 0.2 }}
            >
              <a
                href={downloadUrl}
                className="inline-flex items-center gap-3 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-foreground shadow-lg transition hover:bg-white/90"
              >
                <Smartphone className="h-5 w-5" />
                <div className="text-left">
                  <div className="text-[10px] font-normal leading-none opacity-60">Download on</div>
                  <div className="text-sm font-bold leading-none">Android</div>
                </div>
              </a>
            </motion.div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
