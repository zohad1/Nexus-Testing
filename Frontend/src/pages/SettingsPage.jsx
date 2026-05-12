import { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import usePlanStore from '../store/usePlanStore';
import * as Dialog from '@radix-ui/react-dialog';
import * as Select from '@radix-ui/react-select';
import {
  User, Shield, Bell, Link, Palette, AlertTriangle, Database,
  ChevronDown, Eye, EyeOff, Download, Plus, X, Copy, Check,
  Smartphone, Mail as MailIcon, Monitor, LogOut, CreditCard,
} from 'lucide-react';
import PlanSettings from './settings/PlanSettings';
import { pageVariants } from '../lib/animations';
import { useToast } from '../hooks/useToast';
import { exchangeAPI } from '../lib/api';

/* ── Constants ─────────────────────────────────────────────────────────────── */
const COINS = ['BTC','ETH','SOL','BNB','ADA','XRP','DOGE','AVAX','MATIC','LINK'];

const NAV = [
  { section: 'ACCOUNT', items: [
    { id: 'profile',    icon: User,          label: 'Profile'             },
    { id: 'security',   icon: Shield,        label: 'Security'            },
    { id: 'notifs',     icon: Bell,          label: 'Notifications'       },
    { id: 'connected',  icon: Link,          label: 'Connected Accounts'  },
  ]},
  { section: 'PREFERENCES', items: [
    { id: 'appearance', icon: Palette,       label: 'Appearance'          },
    { id: 'alerts',     icon: AlertTriangle, label: 'Alert Configuration' },
    { id: 'data',       icon: Database,      label: 'Data & Privacy'      },
  ]},
  { section: 'BILLING', items: [
    { id: 'plan',       icon: CreditCard,    label: 'Plan & Billing'      },
  ]},
];

const TIMEZONES = ['UTC','EST (UTC-5)','PST (UTC-8)','PKT (UTC+5)','IST (UTC+5:30)','GMT (UTC+0)','CET (UTC+1)','JST (UTC+9)'];
const CURRENCIES = ['USD','EUR','GBP'];

/* ── Shared styles ─────────────────────────────────────────────────────────── */
const panel = { background:'#FFFFFF', border:'1px solid rgba(0,0,0,0.08)', borderRadius:8 };
const inputStyle = {
  width:'100%', padding:'10px 14px', background:'#FFFFFF',
  border:'1px solid rgba(0,0,0,0.15)', borderRadius:6,
  fontSize:14, color:'#0A0A0A', outline:'none', boxSizing:'border-box', fontFamily:'inherit',
};
const monoSm = { fontFamily:"'JetBrains Mono', monospace", fontSize:11 };
const sectionTitle = { fontSize:22, fontWeight:700, color:'#0A0A0A', fontFamily:"'Syne', sans-serif", margin:0 };
const sectionSub   = { fontSize:14, color:'#4B5563', marginTop:4, marginBottom:0 };
const divider      = { height:1, background:'rgba(0,0,0,0.08)', margin:'20px 0' };

/* ── Helpers ───────────────────────────────────────────────────────────────── */
function Label({ children }) {
  return <div style={{ fontSize:12, color:'#4B5563', marginBottom:6, fontWeight:500 }}>{children}</div>;
}

function Toggle({ on, onToggle, small }) {
  const w = small ? 34 : 40, h = small ? 18 : 22, r = h/2, knob = h-6;
  return (
    <button onClick={onToggle} style={{
      width:w, height:h, borderRadius:r, border:'none', cursor:'pointer', padding:0, position:'relative', flexShrink:0,
      background: on ? '#0A0A0A' : 'rgba(0,0,0,0.12)', transition:'background 0.2s',
    }}>
      <span style={{
        position:'absolute', top:3, left: on ? w-knob-3 : 3,
        width:knob, height:knob, borderRadius:'50%', background:'#FFFFFF',
        boxShadow:'0 1px 3px rgba(0,0,0,0.2)', transition:'left 0.2s',
      }}/>
    </button>
  );
}

function PillGroup({ options, active, onSelect }) {
  return (
    <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
      {options.map(o => (
        <button key={o} onClick={() => onSelect(o)} style={{
          padding:'6px 14px', borderRadius:20, border: active===o ? 'none' : '1px solid rgba(0,0,0,0.12)',
          background: active===o ? '#0A0A0A' : '#F1F3F5',
          color: active===o ? '#FFFFFF' : '#4B5563',
          fontSize:13, cursor:'pointer', fontWeight: active===o ? 600 : 400, transition:'all 0.12s',
        }}>{o}</button>
      ))}
    </div>
  );
}

function NxSelect({ value, onValueChange, options, placeholder, width=180 }) {
  return (
    <Select.Root value={value} onValueChange={onValueChange}>
      <Select.Trigger style={{
        width, display:'flex', alignItems:'center', justifyContent:'space-between',
        padding:'9px 12px', background:'#FFFFFF', border:'1px solid rgba(0,0,0,0.15)',
        borderRadius:6, fontSize:13, color:'#0A0A0A', cursor:'pointer', outline:'none', fontFamily:'inherit',
      }}>
        <Select.Value placeholder={placeholder}/>
        <Select.Icon><ChevronDown size={13} color="#4B5563"/></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper" sideOffset={4} style={{
          background:'#FFFFFF', border:'1px solid rgba(0,0,0,0.1)', borderRadius:8, padding:4,
          boxShadow:'0 4px 20px rgba(0,0,0,0.1)', zIndex:500, minWidth:width,
        }}>
          <Select.Viewport>
            {options.map(o => (
              <Select.Item key={o} value={o} style={{
                padding:'8px 12px', cursor:'pointer', borderRadius:4, fontSize:13, color:'#0A0A0A', outline:'none',
              }}
                onMouseEnter={e => e.currentTarget.style.background='#F8F9FA'}
                onMouseLeave={e => e.currentTarget.style.background='transparent'}
              >
                <Select.ItemText>{o}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

function SectionHeader({ title, subtitle }) {
  return (
    <>
      <h2 style={sectionTitle}>{title}</h2>
      <p style={sectionSub}>{subtitle}</p>
      <div style={divider}/>
    </>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   SECTION: PROFILE
══════════════════════════════════════════════════════════════════════════════ */
function ProfileSection() {
  const { toast } = useToast();
  const [form, setForm] = useState({
    fullName:'Zohad Ahmed', displayName:'Zohad', email:'zohad@nexus.app',
    jobTitle:'Portfolio Manager', bio:'', timezone:'PKT (UTC+5)', currency:'USD', dateFormat:'YYYY-MM-DD',
  });
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);

  function save() {
    setSaving(true);
    setTimeout(() => { setSaving(false); toast.success('Profile saved', 'Your profile has been updated.'); }, 1200);
  }

  return (
    <div>
      <SectionHeader title="Profile" subtitle="Manage your personal information and preferences"/>

      {/* Avatar block */}
      <div style={{ ...panel, padding:20, marginBottom:24, display:'flex', alignItems:'center', gap:20 }}>
        <div style={{
          width:72, height:72, borderRadius:'50%', background:'#0A0A0A', flexShrink:0,
          display:'flex', alignItems:'center', justifyContent:'center',
        }}>
          <span style={{ fontFamily:"'Syne', sans-serif", fontSize:24, fontWeight:700, color:'#FFFFFF' }}>ZA</span>
        </div>
        <div style={{ flex:1 }}>
          <div style={{ fontWeight:600, fontSize:16, color:'#0A0A0A' }}>Zohad Ahmed</div>
          <div style={{ fontSize:13, color:'#9CA3AF', marginTop:2 }}>zohad@nexus.app</div>
        </div>
        <button style={{
          padding:'7px 14px', background:'none', border:'1px solid rgba(0,0,0,0.15)',
          borderRadius:6, fontSize:13, cursor:'pointer', color:'#0A0A0A',
        }}>Change Photo</button>
      </div>

      {/* Form grid */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, marginBottom:16 }}>
        {[
          ['Full Name','fullName','text'],
          ['Display Name','displayName','text'],
          ['Email','email','email'],
          ['Job Title','jobTitle','text'],
        ].map(([lbl, key, type]) => (
          <div key={key}>
            <Label>{lbl}</Label>
            <input type={type} value={form[key]} onChange={e => setForm(f=>({...f,[key]:e.target.value}))} style={inputStyle}/>
          </div>
        ))}
      </div>

      {/* Bio */}
      <div style={{ marginBottom:16 }}>
        <Label>Bio</Label>
        <textarea value={bio} onChange={e => setBio(e.target.value.slice(0,200))} rows={3} maxLength={200}
          style={{ ...inputStyle, resize:'vertical', lineHeight:1.5 }}
          placeholder="Tell your team about yourself..."/>
        <div style={{ textAlign:'right', fontSize:11, color:'#9CA3AF', marginTop:4 }}>{bio.length} / 200</div>
      </div>

      {/* Timezone + Currency */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, marginBottom:16 }}>
        <div>
          <Label>Timezone</Label>
          <NxSelect value={form.timezone} onValueChange={v=>setForm(f=>({...f,timezone:v}))} options={TIMEZONES} width="100%"/>
        </div>
        <div>
          <Label>Currency Display</Label>
          <NxSelect value={form.currency} onValueChange={v=>setForm(f=>({...f,currency:v}))} options={CURRENCIES} width="100%"/>
        </div>
      </div>

      {/* Date format */}
      <div style={{ marginBottom:24 }}>
        <Label>Date Format</Label>
        <PillGroup options={['MM/DD/YYYY','DD/MM/YYYY','YYYY-MM-DD']} active={form.dateFormat} onSelect={v=>setForm(f=>({...f,dateFormat:v}))}/>
      </div>

      <button onClick={save} disabled={saving} style={{
        padding:'10px 24px', background:'#0A0A0A', color:'#FFFFFF', border:'none', borderRadius:6,
        fontSize:13, fontWeight:600, cursor: saving?'default':'pointer', opacity: saving?0.7:1,
        display:'flex', alignItems:'center', gap:8,
      }}>
        {saving && <span style={{ width:12,height:12,border:'2px solid rgba(255,255,255,0.3)',borderTopColor:'#fff',borderRadius:'50%',display:'inline-block',animation:'spin 0.7s linear infinite' }}/>}
        {saving ? 'Saving…' : 'Save Changes'}
      </button>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   SECTION: SECURITY
══════════════════════════════════════════════════════════════════════════════ */
function PasswordStrength({ password }) {
  function score(p) {
    let s = 0;
    if (p.length >= 8) s++;
    if (/[A-Z]/.test(p)) s++;
    if (/[0-9]/.test(p)) s++;
    if (/[^A-Za-z0-9]/.test(p)) s++;
    return s;
  }
  const s = score(password);
  const labels = ['','Too Weak','Weak','Fair','Strong'];
  const colors = ['','#DC2626','#D97706','#EAB308','#16A34A'];
  return password ? (
    <div style={{ marginTop:6 }}>
      <div style={{ display:'flex', gap:4, marginBottom:4 }}>
        {[1,2,3,4].map(i => (
          <div key={i} style={{ flex:1, height:3, borderRadius:2, background: i<=s ? colors[s] : 'rgba(0,0,0,0.08)', transition:'background 0.2s' }}/>
        ))}
      </div>
      <div style={{ fontSize:11, color: colors[s] }}>{labels[s]}</div>
    </div>
  ) : null;
}

function SecuritySection() {
  const { toast } = useToast();
  const [cur, setCur] = useState(''); const [nw, setNw] = useState(''); const [conf, setConf] = useState('');
  const [showCur, setShowCur] = useState(false); const [showNw, setShowNw] = useState(false);
  const [twoFA, setTwoFA] = useState(false);
  const [backupCodes, setBackupCodes] = useState(null);

  const SESSIONS = [
    { browser:'Chrome / Windows', loc:'Islamabad, PK', when:'Current', current:true },
    { browser:'Firefox / Windows', loc:'Islamabad, PK', when:'2 days ago', current:false },
    { browser:'Mobile Safari / iOS', loc:'Islamabad, PK', when:'5 days ago', current:false },
  ];

  function genBackup() {
    setBackupCodes(Array.from({length:10},()=>Math.random().toString(36).slice(2,10).toUpperCase()));
  }

  const EyeBtn = ({ show, toggle }) => (
    <button onClick={toggle} type="button" style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', background:'none', border:'none', cursor:'pointer', color:'#9CA3AF', padding:0 }}>
      {show ? <EyeOff size={15}/> : <Eye size={15}/>}
    </button>
  );

  return (
    <div>
      <SectionHeader title="Security" subtitle="Manage your password, 2FA, and active sessions"/>

      {/* Change Password */}
      <div style={{ ...panel, padding:24, marginBottom:20 }}>
        <div style={{ fontSize:16, fontWeight:600, color:'#0A0A0A', marginBottom:16 }}>Change Password</div>
        <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
          <div>
            <Label>Current Password</Label>
            <div style={{ position:'relative' }}>
              <input type={showCur?'text':'password'} value={cur} onChange={e=>setCur(e.target.value)} style={{ ...inputStyle, paddingRight:40 }}/>
              <EyeBtn show={showCur} toggle={()=>setShowCur(p=>!p)}/>
            </div>
          </div>
          <div>
            <Label>New Password</Label>
            <div style={{ position:'relative' }}>
              <input type={showNw?'text':'password'} value={nw} onChange={e=>setNw(e.target.value)} style={{ ...inputStyle, paddingRight:40 }}/>
              <EyeBtn show={showNw} toggle={()=>setShowNw(p=>!p)}/>
            </div>
            <PasswordStrength password={nw}/>
          </div>
          <div>
            <Label>Confirm New Password</Label>
            <input type="password" value={conf} onChange={e=>setConf(e.target.value)}
              style={{ ...inputStyle, borderColor: conf && conf!==nw ? '#DC2626' : 'rgba(0,0,0,0.15)' }}/>
            {conf && conf!==nw && <div style={{ fontSize:11, color:'#DC2626', marginTop:4 }}>Passwords do not match</div>}
          </div>
        </div>
        <button onClick={()=>toast.success('Password updated','Your password has been changed.')} style={{
          marginTop:16, padding:'10px 20px', background:'#0A0A0A', color:'#FFFFFF',
          border:'none', borderRadius:6, fontSize:13, fontWeight:600, cursor:'pointer',
        }}>Update Password</button>
      </div>

      {/* 2FA */}
      <div style={{ ...panel, padding:24, marginBottom:20 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16 }}>
          <div>
            <div style={{ fontSize:16, fontWeight:600, color:'#0A0A0A' }}>Two-Factor Authentication</div>
            <div style={{ fontSize:12, color:'#4B5563', marginTop:2 }}>Add an extra layer of security to your account</div>
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <span style={{
              ...monoSm, fontWeight:600, padding:'3px 8px', borderRadius:4,
              background: twoFA ? 'rgba(22,163,74,0.08)' : 'rgba(220,38,38,0.08)',
              color: twoFA ? '#16A34A' : '#DC2626',
            }}>{twoFA ? 'ENABLED' : 'DISABLED'}</span>
            <Toggle on={twoFA} onToggle={()=>setTwoFA(p=>!p)}/>
          </div>
        </div>
        <AnimatePresence>
          {twoFA && (
            <motion.div initial={{opacity:0,height:0}} animate={{opacity:1,height:'auto'}} exit={{opacity:0,height:0}} style={{overflow:'hidden'}}>
              <div style={{ display:'flex', gap:24, alignItems:'flex-start' }}>
                {/* QR placeholder */}
                <div style={{ width:160, height:160, background:'#F1F3F5', border:'2px dashed rgba(0,0,0,0.15)', borderRadius:8, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                  <span style={{ fontSize:12, color:'#9CA3AF' }}>QR Code</span>
                </div>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:13, color:'#4B5563', marginBottom:12 }}>Scan with Google Authenticator or Authy</div>
                  <Label>Manual Key</Label>
                  <div style={{
                    ...monoSm, fontSize:13, padding:'10px 12px', background:'#F1F3F5',
                    borderRadius:6, color:'#0A0A0A', letterSpacing:'0.05em', marginBottom:16,
                  }}>NEXS-4X7K-P2MQ-8J3R</div>
                  {!backupCodes ? (
                    <button onClick={genBackup} style={{ padding:'8px 14px', background:'none', border:'1px solid rgba(0,0,0,0.15)', borderRadius:6, fontSize:13, cursor:'pointer', color:'#0A0A0A' }}>
                      Generate Backup Codes
                    </button>
                  ) : (
                    <div>
                      <div style={{ fontSize:12, fontWeight:600, color:'#0A0A0A', marginBottom:8 }}>Backup Codes</div>
                      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:6, marginBottom:12 }}>
                        {backupCodes.map(c => (
                          <div key={c} style={{ ...monoSm, fontSize:13, padding:'6px 10px', background:'#F8F9FA', borderRadius:4, color:'#0A0A0A' }}>{c}</div>
                        ))}
                      </div>
                      <button style={{ padding:'7px 14px', background:'none', border:'1px solid rgba(0,0,0,0.15)', borderRadius:6, fontSize:13, cursor:'pointer', color:'#0A0A0A', display:'flex', alignItems:'center', gap:6 }}>
                        <Download size={13}/> Download Codes
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Active Sessions */}
      <div style={{ ...panel, padding:24 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16 }}>
          <div style={{ fontSize:16, fontWeight:600, color:'#0A0A0A' }}>Active Sessions</div>
          <button style={{ background:'none', border:'none', cursor:'pointer', fontSize:13, color:'#DC2626' }}>Revoke All Others</button>
        </div>
        {SESSIONS.map((s, i) => (
          <div key={i} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'14px 0', borderBottom: i<SESSIONS.length-1 ? '1px solid rgba(0,0,0,0.06)' : 'none' }}>
            <div>
              <div style={{ fontSize:13, fontWeight:500, color:'#0A0A0A' }}>{s.browser}</div>
              <div style={{ fontSize:12, color:'#4B5563', marginTop:2 }}>{s.loc} · {s.when}</div>
            </div>
            {s.current
              ? <span style={{ ...monoSm, padding:'3px 8px', borderRadius:4, background:'rgba(22,163,74,0.08)', color:'#16A34A', fontWeight:600 }}>CURRENT</span>
              : <button style={{ background:'none', border:'none', cursor:'pointer', fontSize:13, color:'#DC2626' }}>Revoke</button>
            }
          </div>
        ))}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   SECTION: NOTIFICATIONS
══════════════════════════════════════════════════════════════════════════════ */
const ALERT_ROWS = ['Critical Anomaly','High Anomaly','Sentiment Alert','Forecast Signal','Portfolio Drop','Weekly Digest'];

function NotifsSection() {
  const CHANNELS = [
    { id:'inapp',  label:'In-App', Icon:Monitor   },
    { id:'email',  label:'Email',  Icon:MailIcon   },
    { id:'sms',    label:'SMS',    Icon:Smartphone },
  ];
  const init = () => Object.fromEntries(ALERT_ROWS.map(r=>[r,true]));
  const [master, setMaster]   = useState({ inapp:true, email:true, sms:false });
  const [prefs, setPrefs]     = useState({ inapp:init(), email:init(), sms:init() });
  const [quiet, setQuiet]     = useState(false);
  const [from, setFrom]       = useState('22:00'); const [to, setTo] = useState('08:00');
  const [minSev, setMinSev]   = useState({ inapp:'All', email:'High+', sms:'Critical Only' });
  const sevOpts = ['All','High+','Critical Only'];

  function toggle(ch, row) {
    setPrefs(p=>({ ...p, [ch]: { ...p[ch], [row]: !p[ch][row] } }));
  }

  return (
    <div>
      <SectionHeader title="Notifications" subtitle="Configure how and when you receive alerts"/>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:16, marginBottom:20 }}>
        {CHANNELS.map(ch => (
          <div key={ch.id} style={{ ...panel, padding:20 }}>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
              <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                <ch.Icon size={16} color="#4B5563"/>
                <span style={{ fontSize:14, fontWeight:600, color:'#0A0A0A' }}>{ch.label}</span>
              </div>
              <Toggle on={master[ch.id]} onToggle={()=>setMaster(m=>({...m,[ch.id]:!m[ch.id]}))} small/>
            </div>
            <div style={{ height:1, background:'rgba(0,0,0,0.08)', marginBottom:8 }}/>
            {ALERT_ROWS.map((row,i) => (
              <div key={row} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'9px 0', borderBottom: i<ALERT_ROWS.length-1?'1px solid rgba(0,0,0,0.06)':'none' }}>
                <span style={{ fontSize:12, color:'#0A0A0A' }}>{row}</span>
                <Toggle on={prefs[ch.id][row]} onToggle={()=>toggle(ch.id,row)} small/>
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Quiet Hours */}
      <div style={{ ...panel, padding:20, marginBottom:16 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom: quiet?16:0 }}>
          <div>
            <div style={{ fontSize:14, fontWeight:600, color:'#0A0A0A' }}>Quiet Hours</div>
            <div style={{ fontSize:12, color:'#4B5563', marginTop:2 }}>No alerts during this period (except Critical)</div>
          </div>
          <Toggle on={quiet} onToggle={()=>setQuiet(p=>!p)} small/>
        </div>
        <AnimatePresence>
          {quiet && (
            <motion.div initial={{opacity:0,height:0}} animate={{opacity:1,height:'auto'}} exit={{opacity:0,height:0}} style={{overflow:'hidden'}}>
              <div style={{ display:'flex', gap:16, alignItems:'center' }}>
                <div style={{ flex:1 }}><Label>From</Label><input type="time" value={from} onChange={e=>setFrom(e.target.value)} style={inputStyle}/></div>
                <div style={{ flex:1 }}><Label>To</Label><input type="time" value={to} onChange={e=>setTo(e.target.value)} style={inputStyle}/></div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Minimum Severity */}
      <div style={{ ...panel, padding:20 }}>
        <div style={{ fontSize:14, fontWeight:600, color:'#0A0A0A', marginBottom:16 }}>Minimum Alert Severity</div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:16 }}>
          {CHANNELS.map(ch => (
            <div key={ch.id}>
              <Label>{ch.label} Minimum</Label>
              <NxSelect value={minSev[ch.id]} onValueChange={v=>setMinSev(m=>({...m,[ch.id]:v}))} options={sevOpts} width="100%"/>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   SECTION: APPEARANCE
══════════════════════════════════════════════════════════════════════════════ */
function AppearanceSection() {
  const [theme, setTheme]       = useState('Light');
  const [fontSize, setFontSize] = useState('Medium');
  const [compact, setCompact]   = useState(false);
  const [anims, setAnims]       = useState(true);
  const [tooltips, setTooltips] = useState(true);
  const [chartStyle, setChart]  = useState('Line');

  const themes = [
    { id:'Dark',   bg:'#0A0A0A', sidebar:'#1A1A1A', content:'#111' },
    { id:'Light',  bg:'#FFFFFF', sidebar:'#F8F9FA', content:'#FFF' },
    { id:'System', gradient:true },
  ];

  return (
    <div>
      <SectionHeader title="Appearance" subtitle="Customize how NEXUS looks and feels"/>

      {/* Theme cards */}
      <div style={{ marginBottom:24 }}>
        <Label>Theme</Label>
        <div style={{ display:'flex', gap:16 }}>
          {themes.map(t => {
            const active = theme===t.id;
            return (
              <div key={t.id} onClick={()=>setTheme(t.id)} style={{ cursor:'pointer', textAlign:'center' }}>
                <div style={{
                  width:120, height:80, borderRadius:8, overflow:'hidden', position:'relative',
                  border: active ? '2px solid #0A0A0A' : '1px solid rgba(0,0,0,0.08)',
                  transition:'border 0.15s',
                  background: t.gradient ? 'linear-gradient(135deg, #0A0A0A 50%, #F8F9FA 50%)' : t.bg,
                }}>
                  {!t.gradient && (
                    <div style={{ display:'flex', height:'100%' }}>
                      <div style={{ width:28, background:t.sidebar, height:'100%' }}/>
                      <div style={{ flex:1, background:t.content, height:'100%', padding:6 }}>
                        <div style={{ height:6, background: t.id==='Dark'?'rgba(255,255,255,0.1)':'rgba(0,0,0,0.08)', borderRadius:2, marginBottom:4, width:'80%' }}/>
                        <div style={{ height:6, background: t.id==='Dark'?'rgba(255,255,255,0.06)':'rgba(0,0,0,0.05)', borderRadius:2, width:'60%' }}/>
                      </div>
                    </div>
                  )}
                  {active && (
                    <div style={{ position:'absolute', top:6, right:6, width:18, height:18, background:'#0A0A0A', borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center' }}>
                      <Check size={10} color="#FFFFFF"/>
                    </div>
                  )}
                </div>
                <div style={{ fontSize:12, color: active?'#0A0A0A':'#4B5563', fontWeight: active?600:400, marginTop:6 }}>{t.id}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Font size */}
      <div style={{ marginBottom:20 }}>
        <Label>Font Size</Label>
        <PillGroup options={['Small','Medium','Large']} active={fontSize} onSelect={setFontSize}/>
      </div>

      {/* Toggles */}
      <div style={{ ...panel, padding:20, marginBottom:20 }}>
        {[
          { label:'Compact Mode', desc:'Reduce spacing for more data density', on:compact, set:setCompact },
          { label:'Animations',   desc:'Enable UI animations and transitions', on:anims,   set:setAnims   },
          { label:'Chart Tooltips',desc:'Show detailed tooltips on chart hover', on:tooltips,set:setTooltips},
        ].map((r,i,arr) => (
          <div key={r.label} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 0', borderBottom: i<arr.length-1?'1px solid rgba(0,0,0,0.06)':'none' }}>
            <div>
              <div style={{ fontSize:14, fontWeight:500, color:'#0A0A0A' }}>{r.label}</div>
              <div style={{ fontSize:12, color:'#4B5563', marginTop:2 }}>{r.desc}</div>
            </div>
            <Toggle on={r.on} onToggle={()=>r.set(p=>!p)}/>
          </div>
        ))}
      </div>

      {/* Chart style */}
      <div>
        <Label>Default Chart Style</Label>
        <PillGroup options={['Line','Candles','Area']} active={chartStyle} onSelect={setChart}/>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   SECTION: ALERT CONFIG
══════════════════════════════════════════════════════════════════════════════ */
const METRICS   = ['RSI','Sentiment Score','Anomaly Score','Price Change%','Volume Change%'];
const OPERATORS = ['>','<','>=','<=','='];

function AlertConfigSection() {
  const [sens, setSens] = useState(7);
  const sensLabel = sens<=2?'Low Sensitivity':sens<=5?'Medium Sensitivity':sens<=8?'High Sensitivity':'Max Sensitivity';

  const initCoin = () => ({ enabled:true, minScore:0.5, severity:'Medium' });
  const [coinCfg, setCoinCfg] = useState(Object.fromEntries(COINS.map(c=>[c,initCoin()])));

  const [conditions, setConditions] = useState([{ id:1, metric:'RSI', op:'>', value:'' }]);
  function addCond() { setConditions(p=>[...p,{ id:Date.now(), metric:'RSI', op:'>', value:'' }]); }
  function removeCond(id) { setConditions(p=>p.filter(c=>c.id!==id)); }
  function setCond(id, key, val) { setConditions(p=>p.map(c=>c.id===id?{...c,[key]:val}:c)); }

  return (
    <div>
      <SectionHeader title="Alert Configuration" subtitle="Tune sensitivity, per-coin rules, and custom signals"/>

      {/* Sensitivity slider */}
      <div style={{ ...panel, padding:24, marginBottom:20 }}>
        <div style={{ fontSize:15, fontWeight:600, color:'#0A0A0A', marginBottom:4 }}>Anomaly Sensitivity</div>
        <div style={{ fontSize:13, color:'#4B5563', marginBottom:16 }}>Current: <strong>{sens} — {sensLabel}</strong></div>
        <input type="range" min={1} max={10} value={sens} onChange={e=>setSens(+e.target.value)}
          style={{ width:'100%', accentColor:'#0A0A0A', cursor:'pointer' }}/>
        <div style={{ display:'flex', justifyContent:'space-between', marginTop:6 }}>
          <span style={{ ...monoSm, color:'#9CA3AF' }}>Fewer alerts (1)</span>
          <span style={{ ...monoSm, color:'#9CA3AF' }}>More alerts (10)</span>
        </div>
      </div>

      {/* Per-coin table */}
      <div style={{ ...panel, marginBottom:20, overflow:'hidden' }}>
        <div style={{ padding:'16px 20px', borderBottom:'1px solid rgba(0,0,0,0.08)', fontSize:15, fontWeight:600, color:'#0A0A0A' }}>Per-Coin Configuration</div>
        <table style={{ width:'100%', borderCollapse:'collapse' }}>
          <thead>
            <tr style={{ background:'#F8F9FA', borderBottom:'1px solid rgba(0,0,0,0.08)' }}>
              {['COIN','ENABLE','MIN SCORE','SEVERITY'].map(h=>(
                <th key={h} style={{ ...monoSm, padding:'9px 16px', textAlign:'left', color:'#4B5563', fontWeight:500, textTransform:'uppercase', letterSpacing:'0.04em' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COINS.map((c,i)=>(
              <tr key={c} style={{ borderBottom:'1px solid rgba(0,0,0,0.06)', background:'#FFFFFF' }}>
                <td style={{ padding:'10px 16px' }}>
                  <span style={{ ...monoSm, fontWeight:700, fontSize:12, background:'#F1F3F5', padding:'3px 8px', borderRadius:4 }}>{c}</span>
                </td>
                <td style={{ padding:'10px 16px' }}>
                  <Toggle on={coinCfg[c].enabled} onToggle={()=>setCoinCfg(p=>({...p,[c]:{...p[c],enabled:!p[c].enabled}}))} small/>
                </td>
                <td style={{ padding:'10px 16px' }}>
                  <input type="number" min={0} max={1} step={0.1} value={coinCfg[c].minScore}
                    onChange={e=>setCoinCfg(p=>({...p,[c]:{...p[c],minScore:e.target.value}}))}
                    style={{ ...inputStyle, width:80, padding:'6px 10px', fontSize:13 }}/>
                </td>
                <td style={{ padding:'10px 16px' }}>
                  <NxSelect value={coinCfg[c].severity} onValueChange={v=>setCoinCfg(p=>({...p,[c]:{...p[c],severity:v}}))}
                    options={['Low','Medium','High','Critical']} width={110}/>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Custom signal builder */}
      <div style={{ ...panel, padding:24 }}>
        <div style={{ fontSize:15, fontWeight:600, color:'#0A0A0A', marginBottom:4 }}>Custom Signal Conditions</div>
        <div style={{ fontSize:13, color:'#4B5563', marginBottom:16 }}>Alert me when ALL of these conditions are true</div>
        <div style={{ display:'flex', flexDirection:'column', gap:8, marginBottom:12 }}>
          {conditions.map(cond=>(
            <div key={cond.id} style={{ display:'flex', alignItems:'center', gap:8, padding:'10px 12px', border:'1px solid rgba(0,0,0,0.08)', borderRadius:6 }}>
              <NxSelect value={cond.metric} onValueChange={v=>setCond(cond.id,'metric',v)} options={METRICS} width={160}/>
              <NxSelect value={cond.op}     onValueChange={v=>setCond(cond.id,'op',v)}     options={OPERATORS} width={70}/>
              <input type="number" placeholder="Value" value={cond.value} onChange={e=>setCond(cond.id,'value',e.target.value)}
                style={{ ...inputStyle, width:100, padding:'9px 12px', fontSize:13 }}/>
              <button onClick={()=>removeCond(cond.id)} style={{ background:'none', border:'none', cursor:'pointer', color:'#9CA3AF', padding:4, lineHeight:1, marginLeft:'auto' }}>
                <X size={14}/>
              </button>
            </div>
          ))}
        </div>
        <button onClick={addCond} style={{ display:'flex', alignItems:'center', gap:6, padding:'8px 14px', background:'none', border:'1px solid rgba(0,0,0,0.15)', borderRadius:6, fontSize:13, cursor:'pointer', color:'#0A0A0A' }}>
          <Plus size={14}/> Add Condition
        </button>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   SECTION: DATA & PRIVACY
══════════════════════════════════════════════════════════════════════════════ */
function DataSection() {
  const { toast } = useToast();
  const [analytics, setAnalytics] = useState(true);
  const [cookies, setCookies]     = useState('Functional');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteInput, setDeleteInput] = useState('');

  return (
    <div>
      <SectionHeader title="Data & Privacy" subtitle="Control your data, analytics, and account deletion"/>

      {/* Export */}
      <div style={{ ...panel, padding:24, marginBottom:20 }}>
        <div style={{ fontSize:15, fontWeight:600, color:'#0A0A0A', marginBottom:4 }}>Export Your Data</div>
        <div style={{ fontSize:13, color:'#4B5563', marginBottom:16 }}>Download all your data including portfolio, alerts, settings, and activity</div>
        <button onClick={()=>toast.success('Export started','Your data export is being prepared.')} style={{ display:'flex', alignItems:'center', gap:6, padding:'9px 16px', background:'none', border:'1px solid rgba(0,0,0,0.15)', borderRadius:6, fontSize:13, cursor:'pointer', color:'#0A0A0A' }}>
          <Download size={14}/> Download My Data
        </button>
      </div>

      {/* Analytics */}
      <div style={{ ...panel, padding:20, marginBottom:20 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <div>
            <div style={{ fontSize:14, fontWeight:500, color:'#0A0A0A' }}>Anonymous usage analytics</div>
            <div style={{ fontSize:12, color:'#4B5563', marginTop:2 }}>Help us improve NEXUS by sharing anonymous usage data</div>
          </div>
          <Toggle on={analytics} onToggle={()=>setAnalytics(p=>!p)}/>
        </div>
      </div>

      {/* Cookie Preferences */}
      <div style={{ ...panel, padding:20, marginBottom:20 }}>
        <div style={{ fontSize:14, fontWeight:600, color:'#0A0A0A', marginBottom:12 }}>Cookie Preferences</div>
        <PillGroup options={['Necessary Only','Functional','All']} active={cookies} onSelect={setCookies}/>
      </div>

      {/* Danger Zone */}
      <div style={{ border:'1px solid rgba(220,38,38,0.2)', background:'rgba(220,38,38,0.02)', borderRadius:8, padding:24 }}>
        <div style={{ fontSize:16, fontWeight:700, color:'#DC2626', marginBottom:8 }}>Danger Zone</div>
        <div style={{ fontSize:13, color:'#4B5563', marginBottom:16 }}>Once you delete your account, there is no going back. Please be certain.</div>
        <button onClick={()=>setDeleteOpen(true)} style={{
          padding:'9px 18px', background:'transparent', border:'1px solid #DC2626',
          borderRadius:6, color:'#DC2626', fontSize:13, cursor:'pointer', fontWeight:500,
        }}
          onMouseEnter={e=>e.currentTarget.style.background='rgba(220,38,38,0.06)'}
          onMouseLeave={e=>e.currentTarget.style.background='transparent'}
        >Delete Account</button>
      </div>

      {/* Delete confirmation dialog */}
      <Dialog.Root open={deleteOpen} onOpenChange={setDeleteOpen}>
        <Dialog.Portal>
          <Dialog.Overlay style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.3)', zIndex:1000 }}/>
          <Dialog.Content style={{
            position:'fixed', top:'50%', left:'50%', transform:'translate(-50%,-50%)',
            background:'#FFFFFF', borderRadius:12, boxShadow:'0 8px 40px rgba(0,0,0,0.14)',
            padding:28, width:420, zIndex:1001,
          }}>
            <Dialog.Title style={{ margin:'0 0 8px', fontSize:18, fontWeight:700, color:'#0A0A0A', fontFamily:"'Syne',sans-serif" }}>
              Delete Account
            </Dialog.Title>
            <Dialog.Description style={{ margin:'0 0 16px', fontSize:13, color:'#4B5563', lineHeight:1.6 }}>
              This action cannot be undone. All your data will be permanently deleted. Type <strong>DELETE</strong> to confirm.
            </Dialog.Description>
            <input value={deleteInput} onChange={e=>setDeleteInput(e.target.value)} placeholder="Type DELETE"
              style={{ ...inputStyle, marginBottom:20, borderColor: deleteInput&&deleteInput!=='DELETE'?'#DC2626':'rgba(0,0,0,0.15)' }}/>
            <div style={{ display:'flex', gap:10, justifyContent:'flex-end' }}>
              <Dialog.Close asChild>
                <button style={{ padding:'10px 18px', background:'none', border:'1px solid rgba(0,0,0,0.15)', borderRadius:6, fontSize:13, cursor:'pointer', color:'#0A0A0A' }}>Cancel</button>
              </Dialog.Close>
              <button disabled={deleteInput!=='DELETE'} style={{
                padding:'10px 18px', background:'#DC2626', color:'#FFFFFF', border:'none', borderRadius:6,
                fontSize:13, fontWeight:600, cursor: deleteInput==='DELETE'?'pointer':'default', opacity: deleteInput==='DELETE'?1:0.4,
              }}>Delete My Account</button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   SECTION: CONNECTED ACCOUNTS
══════════════════════════════════════════════════════════════════════════════ */
function BinancePanel() {
  const { toast } = useToast();
  const navigate  = useNavigate();

  const [status,      setStatus]      = useState(null);   // null = loading
  const [connected,   setConnected]   = useState(false);
  const [apiKey,      setApiKey]      = useState('');
  const [secretKey,   setSecretKey]   = useState('');
  const [showSecret,  setShowSecret]  = useState(false);
  const [connecting,  setConnecting]  = useState(false);
  const [connError,   setConnError]   = useState('');
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [disconnecting,  setDisconnecting]  = useState(false);

  useEffect(() => {
    exchangeAPI.getStatus()
      .then(res => {
        setStatus(res.data);
        setConnected(res.data.connected);
      })
      .catch(() => {
        setStatus({});
        setConnected(false);
      });
  }, []);

  async function handleConnect() {
    if (!apiKey.trim() || !secretKey.trim()) {
      setConnError('Both API Key and Secret Key are required');
      return;
    }
    setConnecting(true);
    setConnError('');
    try {
      const res = await exchangeAPI.connect(apiKey.trim(), secretKey.trim());
      if (res.data.success) {
        const statusRes = await exchangeAPI.getStatus();
        setStatus(statusRes.data);
        setConnected(true);
        setApiKey('');
        setSecretKey('');
        toast.success('Binance Testnet connected', res.data.message || 'Your API keys have been saved.');
      } else {
        setConnError(res.data.message || 'Connection failed');
      }
    } catch (err) {
      setConnError(err?.response?.data?.detail || err?.response?.data?.message || 'Failed to connect. Check your API keys.');
    } finally {
      setConnecting(false);
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    try {
      await exchangeAPI.disconnect();
    } catch { /* ignore — backend may already have no record */ }
    setConnected(false);
    setStatus({});
    setDisconnectOpen(false);
    setDisconnecting(false);
    toast.success('Disconnected', 'Binance Testnet has been disconnected.');
  }

  const monoInput = { ...inputStyle, fontFamily:"'JetBrains Mono', monospace", fontSize:13 };

  return (
    <div style={{ ...panel, padding:24, marginBottom:20 }}>
      {/* ── Header ─────────────────────────────────────────────── */}
      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom: connected ? 20 : 16 }}>
        <div style={{ display:'flex', alignItems:'center', gap:14 }}>
          {/* Binance logo mark */}
          <div style={{
            width:44, height:44, borderRadius:10,
            background:'#F0B90B', display:'flex', alignItems:'center',
            justifyContent:'center', flexShrink:0,
          }}>
            <span style={{ fontSize:20, fontWeight:900, color:'#FFFFFF', fontFamily:'monospace' }}>B</span>
          </div>
          <div>
            <div style={{ fontSize:15, fontWeight:700, color:'#0A0A0A' }}>Binance Testnet</div>
            <div style={{ fontSize:12, color:'#4B5563', marginTop:2 }}>
              Paper trading with fake funds — no real money
            </div>
          </div>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          {status === null ? (
            <span style={{ ...monoSm, color:'#9CA3AF' }}>Checking…</span>
          ) : connected ? (
            <>
              <span style={{
                ...monoSm, fontWeight:700, padding:'4px 10px', borderRadius:4,
                background:'rgba(22,163,74,0.08)', color:'#16A34A',
                border:'1px solid rgba(22,163,74,0.2)',
              }}>● CONNECTED</span>
            </>
          ) : (
            <span style={{
              ...monoSm, fontWeight:700, padding:'4px 10px', borderRadius:4,
              background:'rgba(0,0,0,0.06)', color:'#9CA3AF',
              border:'1px solid rgba(0,0,0,0.1)',
            }}>NOT CONNECTED</span>
          )}
        </div>
      </div>

      {/* ── CONNECTED STATE ────────────────────────────────────── */}
      {connected && status && (
        <>
          {/* Info row */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12, marginBottom:20 }}>
            <div style={{ background:'#F8F9FA', borderRadius:6, padding:'12px 14px' }}>
              <div style={{ fontSize:11, color:'#4B5563', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:4 }}>API Key</div>
              <div style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:13, fontWeight:600, color:'#0A0A0A' }}>
                {status.api_key_masked || '••••••••••••'}
              </div>
            </div>
            <div style={{ background:'#F8F9FA', borderRadius:6, padding:'12px 14px' }}>
              <div style={{ fontSize:11, color:'#4B5563', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:4 }}>Account Type</div>
              <div style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:13, fontWeight:600, color:'#0A0A0A' }}>
                {status.account_type || 'SPOT'}
              </div>
            </div>
            <div style={{ background:'#F8F9FA', borderRadius:6, padding:'12px 14px' }}>
              <div style={{ fontSize:11, color:'#4B5563', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:4 }}>Last Synced</div>
              <div style={{ fontSize:13, color:'#0A0A0A' }}>
                {status.last_synced
                  ? new Date(status.last_synced).toLocaleString()
                  : 'Never'}
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div style={{ display:'flex', gap:10 }}>
            <button
              onClick={() => navigate('/app/trading')}
              style={{
                padding:'9px 18px', background:'#0A0A0A', color:'#FFFFFF',
                border:'none', borderRadius:6, fontSize:13, fontWeight:600, cursor:'pointer',
              }}
            >
              View Balances
            </button>
            <button
              onClick={() => navigate('/app/trading')}
              style={{
                padding:'9px 18px', background:'none', color:'#0A0A0A',
                border:'1px solid rgba(0,0,0,0.15)', borderRadius:6, fontSize:13, cursor:'pointer',
              }}
            >
              Place Trade
            </button>
            <button
              onClick={() => setDisconnectOpen(true)}
              style={{
                padding:'9px 18px', background:'transparent', color:'#DC2626',
                border:'1px solid rgba(220,38,38,0.3)', borderRadius:6, fontSize:13,
                cursor:'pointer', marginLeft:'auto',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(220,38,38,0.06)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              Disconnect
            </button>
          </div>
        </>
      )}

      {/* ── NOT CONNECTED STATE — API KEY FORM ─────────────────── */}
      {!connected && status !== null && (
        <div style={{ borderTop:'1px solid rgba(0,0,0,0.08)', paddingTop:20 }}>
          {/* API Key */}
          <div style={{ marginBottom:14 }}>
            <Label>API Key</Label>
            <input
              type="text"
              value={apiKey}
              onChange={e => { setApiKey(e.target.value); setConnError(''); }}
              placeholder="Paste your Binance Testnet API Key"
              style={monoInput}
              autoComplete="off"
              spellCheck={false}
            />
          </div>

          {/* Secret Key */}
          <div style={{ marginBottom:14 }}>
            <Label>Secret Key</Label>
            <div style={{ position:'relative' }}>
              <input
                type={showSecret ? 'text' : 'password'}
                value={secretKey}
                onChange={e => { setSecretKey(e.target.value); setConnError(''); }}
                placeholder="Paste your Binance Testnet Secret Key"
                style={{ ...monoInput, paddingRight:44 }}
                autoComplete="new-password"
                spellCheck={false}
              />
              <button
                type="button"
                onClick={() => setShowSecret(p => !p)}
                style={{
                  position:'absolute', right:12, top:'50%', transform:'translateY(-50%)',
                  background:'none', border:'none', cursor:'pointer', color:'#9CA3AF', padding:0, lineHeight:1,
                }}
              >
                {showSecret ? <EyeOff size={15}/> : <Eye size={15}/>}
              </button>
            </div>
          </div>

          {/* Instructions link */}
          <div style={{ marginBottom:18 }}>
            <a
              href="https://testnet.binance.vision"
              target="_blank"
              rel="noopener noreferrer"
              style={{ fontSize:12, color:'#4B5563', textDecoration:'none', display:'inline-flex', alignItems:'center', gap:4 }}
              onMouseEnter={e => e.currentTarget.style.color = '#0A0A0A'}
              onMouseLeave={e => e.currentTarget.style.color = '#4B5563'}
            >
              How to get your Binance Testnet API keys →
            </a>
          </div>

          {/* Error message */}
          {connError && (
            <div style={{
              background:'rgba(220,38,38,0.06)', border:'1px solid rgba(220,38,38,0.2)',
              borderRadius:6, padding:'10px 12px', fontSize:13, color:'#DC2626', marginBottom:14,
            }}>
              {connError}
            </div>
          )}

          {/* Connect button */}
          <button
            onClick={handleConnect}
            disabled={connecting || !apiKey.trim() || !secretKey.trim()}
            style={{
              padding:'10px 22px',
              background: connecting || !apiKey.trim() || !secretKey.trim() ? '#E5E7EB' : '#0A0A0A',
              color: connecting || !apiKey.trim() || !secretKey.trim() ? '#9CA3AF' : '#FFFFFF',
              border:'none', borderRadius:6, fontSize:13, fontWeight:600,
              cursor: connecting || !apiKey.trim() || !secretKey.trim() ? 'not-allowed' : 'pointer',
              display:'flex', alignItems:'center', gap:8,
            }}
          >
            {connecting && (
              <span style={{
                width:12, height:12, border:'2px solid rgba(255,255,255,0.3)',
                borderTopColor:'#fff', borderRadius:'50%', display:'inline-block',
                animation:'spin 0.7s linear infinite',
              }}/>
            )}
            {connecting ? 'Connecting…' : 'Connect Binance Testnet'}
          </button>
        </div>
      )}

      {/* ── DISCONNECT CONFIRM DIALOG ───────────────────────────── */}
      <Dialog.Root open={disconnectOpen} onOpenChange={setDisconnectOpen}>
        <Dialog.Portal>
          <Dialog.Overlay style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.3)', zIndex:1000 }}/>
          <Dialog.Content style={{
            position:'fixed', top:'50%', left:'50%', transform:'translate(-50%,-50%)',
            background:'#FFFFFF', borderRadius:12, boxShadow:'0 8px 40px rgba(0,0,0,0.14)',
            padding:28, width:400, zIndex:1001,
          }}>
            <Dialog.Title style={{ margin:'0 0 8px', fontSize:18, fontWeight:700, color:'#0A0A0A', fontFamily:"'Syne',sans-serif" }}>
              Disconnect Binance Testnet?
            </Dialog.Title>
            <Dialog.Description style={{ margin:'0 0 20px', fontSize:13, color:'#4B5563', lineHeight:1.6 }}>
              Your API keys will be permanently deleted from NEXUS. You can reconnect at any time.
            </Dialog.Description>
            <div style={{ display:'flex', gap:10, justifyContent:'flex-end' }}>
              <Dialog.Close asChild>
                <button style={{ padding:'10px 18px', background:'none', border:'1px solid rgba(0,0,0,0.15)', borderRadius:6, fontSize:13, cursor:'pointer', color:'#0A0A0A' }}>
                  Cancel
                </button>
              </Dialog.Close>
              <button
                onClick={handleDisconnect}
                disabled={disconnecting}
                style={{
                  padding:'10px 18px', background:'#DC2626', color:'#FFFFFF',
                  border:'none', borderRadius:6, fontSize:13, fontWeight:600,
                  cursor: disconnecting ? 'default' : 'pointer', opacity: disconnecting ? 0.7 : 1,
                  display:'flex', alignItems:'center', gap:8,
                }}
              >
                {disconnecting && (
                  <span style={{ width:12, height:12, border:'2px solid rgba(255,255,255,0.3)', borderTopColor:'#fff', borderRadius:'50%', display:'inline-block', animation:'spin 0.7s linear infinite' }}/>
                )}
                {disconnecting ? 'Disconnecting…' : 'Yes, Disconnect'}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

function ConnectedSection() {
  const { toast } = useToast();
  const hasFeature = usePlanStore(s => s.hasFeature);
  const canUseBinance = hasFeature('binance_connect') || hasFeature('trading_terminal');
  const [googleConn, setGoogleConn] = useState(true);
  const [showNewKey, setShowNewKey] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [copied, setCopied]         = useState(null);

  const KEYS = [
    { name:'Production Key', created:'Jan 15 2026', lastUsed:'2 hours ago',  masked:'nxs_prod_••••••••••3a7f' },
    { name:'Testing Key',    created:'Jan 10 2026', lastUsed:'Never',        masked:'nxs_test_••••••••••9b2c' },
  ];

  function copyKey(masked) {
    navigator.clipboard?.writeText(masked).catch(()=>{});
    setCopied(masked);
    setTimeout(()=>setCopied(null), 1200);
  }

  return (
    <div>
      <SectionHeader title="Connected Accounts" subtitle="Manage external integrations and API access"/>

      {/* Binance Testnet — Trader+ only */}
      {canUseBinance ? (
        <BinancePanel/>
      ) : (
        <div style={{
          background: '#F8F9FA', border: '1px solid rgba(0,0,0,0.08)',
          borderRadius: 10, padding: 24, marginBottom: 20, textAlign: 'center',
        }}>
          <div style={{ fontSize: 24, marginBottom: 12 }}>🔗</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#0A0A0A', marginBottom: 8 }}>
            Binance Integration
          </div>
          <div style={{ fontSize: 13, color: '#4B5563', marginBottom: 16 }}>
            Connect your Binance Testnet account to execute real trades directly from NEXUS AI signals.
          </div>
          <div style={{
            display: 'inline-block', background: 'rgba(0,0,0,0.04)',
            border: '1px solid rgba(0,0,0,0.08)', borderRadius: 20,
            padding: '6px 16px', fontSize: 12, color: '#4B5563',
          }}>
            🔒 Requires Trader plan
          </div>
        </div>
      )}

      {/* Google */}
      <div style={{ ...panel, padding:24, marginBottom:20 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <div style={{ display:'flex', alignItems:'center', gap:14 }}>
            <div style={{ width:40, height:40, borderRadius:8, background:'#F1F3F5', display:'flex', alignItems:'center', justifyContent:'center', fontSize:22 }}>G</div>
            <div>
              <div style={{ fontSize:14, fontWeight:600, color:'#0A0A0A' }}>Google Account</div>
              {googleConn && <div style={{ fontSize:12, color:'#4B5563', marginTop:2 }}>zohad.clasher@gmail.com</div>}
            </div>
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <span style={{ ...monoSm, fontWeight:600, padding:'3px 8px', borderRadius:4,
              background: googleConn?'rgba(22,163,74,0.08)':'rgba(0,0,0,0.06)',
              color: googleConn?'#16A34A':'#9CA3AF' }}>
              {googleConn?'Connected':'Not Connected'}
            </span>
            <button onClick={()=>setGoogleConn(p=>!p)} style={{ padding:'7px 14px', background:'none', border:'1px solid rgba(0,0,0,0.15)', borderRadius:6, fontSize:13, cursor:'pointer', color:'#0A0A0A' }}>
              {googleConn?'Disconnect':'Connect'}
            </button>
          </div>
        </div>
      </div>

      {/* API Keys */}
      <div style={{ ...panel, overflow:'hidden' }}>
        <div style={{ padding:'16px 20px', borderBottom:'1px solid rgba(0,0,0,0.08)', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <div>
            <div style={{ fontSize:15, fontWeight:600, color:'#0A0A0A' }}>API Keys</div>
            <div style={{ fontSize:12, color:'#4B5563', marginTop:2 }}>Use API keys to access NEXUS programmatically</div>
          </div>
          <button onClick={()=>setShowNewKey(p=>!p)} style={{ display:'flex', alignItems:'center', gap:6, padding:'7px 14px', background:'none', border:'1px solid rgba(0,0,0,0.15)', borderRadius:6, fontSize:13, cursor:'pointer', color:'#0A0A0A' }}>
            <Plus size={13}/> Generate New Key
          </button>
        </div>

        {/* Inline new key form */}
        <AnimatePresence>
          {showNewKey && (
            <motion.div initial={{opacity:0,height:0}} animate={{opacity:1,height:'auto'}} exit={{opacity:0,height:0}} style={{overflow:'hidden'}}>
              <div style={{ padding:'14px 20px', borderBottom:'1px solid rgba(0,0,0,0.06)', background:'#F8F9FA', display:'flex', gap:10, alignItems:'center' }}>
                <input value={newKeyName} onChange={e=>setNewKeyName(e.target.value)} placeholder="Key name (e.g. Production)"
                  style={{ ...inputStyle, flex:1, padding:'8px 12px', fontSize:13 }}/>
                <button onClick={()=>{toast.success('API key created',`"${newKeyName}" key has been generated.`);setShowNewKey(false);setNewKeyName('');}}
                  style={{ padding:'8px 14px', background:'#0A0A0A', color:'#FFFFFF', border:'none', borderRadius:6, fontSize:13, fontWeight:600, cursor:'pointer' }}>Create</button>
                <button onClick={()=>setShowNewKey(false)} style={{ padding:'8px 14px', background:'none', border:'1px solid rgba(0,0,0,0.15)', borderRadius:6, fontSize:13, cursor:'pointer', color:'#0A0A0A' }}>Cancel</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Keys table */}
        <table style={{ width:'100%', borderCollapse:'collapse' }}>
          <thead>
            <tr style={{ background:'#F8F9FA', borderBottom:'1px solid rgba(0,0,0,0.08)' }}>
              {['NAME','CREATED','LAST USED','ACTIONS'].map(h=>(
                <th key={h} style={{ ...monoSm, padding:'9px 20px', textAlign:'left', color:'#4B5563', fontWeight:500, textTransform:'uppercase', letterSpacing:'0.04em' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {KEYS.map((k,i)=>(
              <tr key={k.name} style={{ borderBottom: i<KEYS.length-1?'1px solid rgba(0,0,0,0.06)':'none' }}>
                <td style={{ padding:'14px 20px' }}>
                  <div style={{ fontSize:13, fontWeight:500, color:'#0A0A0A' }}>{k.name}</div>
                  <div style={{ ...monoSm, fontSize:12, color:'#9CA3AF', marginTop:3 }}>{k.masked}</div>
                </td>
                <td style={{ ...monoSm, fontSize:12, padding:'14px 20px', color:'#4B5563' }}>{k.created}</td>
                <td style={{ ...monoSm, fontSize:12, padding:'14px 20px', color:'#4B5563' }}>{k.lastUsed}</td>
                <td style={{ padding:'14px 20px' }}>
                  <div style={{ display:'flex', gap:8 }}>
                    <button onClick={()=>copyKey(k.masked)} style={{ display:'flex', alignItems:'center', gap:5, padding:'5px 10px', background:'none', border:'1px solid rgba(0,0,0,0.12)', borderRadius:5, fontSize:12, cursor:'pointer', color:'#0A0A0A' }}>
                      {copied===k.masked ? <><Check size={12} color="#16A34A"/> Copied!</> : <><Copy size={12}/> Copy</>}
                    </button>
                    <button style={{ padding:'5px 10px', background:'none', border:'none', fontSize:12, cursor:'pointer', color:'#DC2626' }}>Revoke</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════════════════
   MAIN PAGE
══════════════════════════════════════════════════════════════════════════════ */
const SECTION_MAP = {
  profile:    <ProfileSection/>,
  security:   <SecuritySection/>,
  notifs:     <NotifsSection/>,
  connected:  <ConnectedSection/>,
  appearance: <AppearanceSection/>,
  alerts:     <AlertConfigSection/>,
  data:       <DataSection/>,
  plan:       <PlanSettings/>,
};

export default function SettingsPage() {
  const [searchParams] = useSearchParams();
  const location       = useLocation();
  const tabParam       = searchParams.get('tab') || location.state?.tab;
  const validTabs      = ['profile','security','notifs','connected','appearance','alerts','data','plan'];
  const [active, setActive] = useState(validTabs.includes(tabParam) ? tabParam : 'profile');

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{ display:'flex', height:'100%', background:'#F8F9FA', minHeight:'100vh' }}
    >
      {/* ── Left nav ───────────────────────────────────────────────────────── */}
      <div style={{
        width:220, flexShrink:0, background:'#F8F9FA',
        borderRight:'1px solid rgba(0,0,0,0.08)',
        display:'flex', flexDirection:'column',
        padding:'24px 12px',
      }}>
        <div style={{ fontSize:20, fontWeight:700, color:'#0A0A0A', fontFamily:"'Syne',sans-serif", padding:'0 12px', marginBottom:16 }}>
          Settings
        </div>

        {NAV.map(group => (
          <div key={group.section}>
            <div style={{ ...monoSm, color:'#9CA3AF', textTransform:'uppercase', letterSpacing:'0.1em', padding:'0 12px', margin:'12px 0 4px' }}>
              {group.section}
            </div>
            {group.items.map(item => {
              const isActive = active===item.id;
              const Icon = item.icon;
              return (
                <div key={item.id} onClick={()=>setActive(item.id)}
                  style={{
                    display:'flex', alignItems:'center', gap:10,
                    padding:'10px 12px', borderRadius:6, cursor:'pointer',
                    background: isActive ? '#0A0A0A' : 'transparent',
                    color: isActive ? '#FFFFFF' : '#4B5563',
                    fontSize:13, marginBottom:2, transition:'background 0.12s, color 0.12s',
                  }}
                  onMouseEnter={e=>{ if(!isActive){ e.currentTarget.style.background='#E9ECEF'; e.currentTarget.style.color='#0A0A0A'; }}}
                  onMouseLeave={e=>{ if(!isActive){ e.currentTarget.style.background='transparent'; e.currentTarget.style.color='#4B5563'; }}}
                >
                  <Icon size={16} color={isActive?'#FFFFFF':'#4B5563'}/>
                  {item.label}
                </div>
              );
            })}
          </div>
        ))}

        {/* Bottom version */}
        <div style={{ marginTop:'auto' }}>
          <div style={{ height:1, background:'rgba(0,0,0,0.08)', margin:'12px 0' }}/>
          <div style={{ ...monoSm, color:'#9CA3AF', padding:'0 12px' }}>NEXUS v1.0.0</div>
        </div>
      </div>

      {/* ── Right content ──────────────────────────────────────────────────── */}
      <div style={{ flex:1, overflowY:'auto', padding:32 }}>
        <div style={{ maxWidth:680 }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              initial={{ opacity:0, y:6 }}
              animate={{ opacity:1, y:0 }}
              exit={{ opacity:0, y:-6 }}
              transition={{ duration:0.15 }}
            >
              {SECTION_MAP[active]}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </motion.div>
  );
}
