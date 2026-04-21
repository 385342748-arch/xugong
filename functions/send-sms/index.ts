import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { crypto } from 'https://deno.land/std@0.177.0/crypto/mod.ts';

// 阿里云短信服务配置
const ALIYUN_ACCESS_KEY_ID = Deno.env.get('ALIYUN_ACCESS_KEY_ID') || '';
const ALIYUN_ACCESS_KEY_SECRET = Deno.env.get('ALIYUN_ACCESS_KEY_SECRET') || '';
const ALIYUN_SMS_SIGN_NAME = Deno.env.get('ALIYUN_SMS_SIGN_NAME') || '徐工日常';
const ALIYUN_SMS_TEMPLATE_CODE = Deno.env.get('ALIYUN_SMS_TEMPLATE_CODE') || '';

// 生成阿里云签名
async function generateAliyunSignature(params: Record<string, string>, accessKeySecret: string): Promise<string> {
  // 1. 参数排序
  const sortedKeys = Object.keys(params).sort();
  const canonicalQueryString = sortedKeys
    .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
    .join('&');

  // 2. 构造待签名字符串
  const stringToSign = `GET&${encodeURIComponent('/')}&${encodeURIComponent(canonicalQueryString)}`;

  // 3. 计算签名
  const key = `${accessKeySecret}&`;
  const signature = await crypto.subtle.sign(
    'HMAC-SHA1',
    await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(key),
      { name: 'HMAC', hash: 'SHA-1' },
      false,
      ['sign']
    ),
    new TextEncoder().encode(stringToSign)
  );

  return btoa(String.fromCharCode(...new Uint8Array(signature)));
}

// 发送阿里云短信
async function sendAliyunSMS(phone: string, code: string): Promise<{ success: boolean; message: string }> {
  if (!ALIYUN_ACCESS_KEY_ID || !ALIYUN_ACCESS_KEY_SECRET || !ALIYUN_SMS_TEMPLATE_CODE) {
    return { success: false, message: '阿里云短信配置未设置' };
  }

  try {
    const timestamp = new Date().toISOString().replace(/\.\d{3}/, '');
    const nonce = Math.random().toString(36).substring(2, 15);

    const params: Record<string, string> = {
      Format: 'JSON',
      Version: '2017-05-25',
      AccessKeyId: ALIYUN_ACCESS_KEY_ID,
      SignatureMethod: 'HMAC-SHA1',
      Timestamp: timestamp,
      SignatureVersion: '1.0',
      SignatureNonce: nonce,
      Action: 'SendSms',
      PhoneNumbers: phone,
      SignName: ALIYUN_SMS_SIGN_NAME,
      TemplateCode: ALIYUN_SMS_TEMPLATE_CODE,
      TemplateParam: JSON.stringify({ code }),
    };

    // 生成签名
    const signature = await generateAliyunSignature(params, ALIYUN_ACCESS_KEY_SECRET);
    params.Signature = signature;

    // 发送请求
    const queryString = Object.keys(params)
      .sort()
      .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
      .join('&');

    const response = await fetch(`https://dysmsapi.aliyuncs.com/?${queryString}`, {
      method: 'GET',
    });

    const result = await response.json();
    console.log('阿里云短信发送结果:', result);

    if (result.Code === 'OK') {
      return { success: true, message: '短信发送成功' };
    } else {
      return { success: false, message: result.Message || '短信发送失败' };
    }
  } catch (error: any) {
    console.error('发送短信失败:', error);
    return { success: false, message: error.message || '短信发送异常' };
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      },
    });
  }

  const corsHeaders = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
  };

  try {
    const { phone } = await req.json();

    if (!phone || !/^1[3-9]\d{9}$/.test(phone)) {
      return new Response(JSON.stringify({ error: '手机号格式不正确' }), {
        status: 400,
        headers: corsHeaders,
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    await supabase.from('sms_codes').insert({
      phone,
      code,
      expires_at: expiresAt,
      used: false,
    });

    // 尝试发送真实短信
    const smsResult = await sendAliyunSMS(phone, code);

    // 如果短信发送失败但配置存在，返回错误
    if (!smsResult.success && ALIYUN_ACCESS_KEY_ID) {
      return new Response(JSON.stringify({
        success: false,
        error: smsResult.message,
        code: code, // 调试用，生产环境建议移除
      }), { headers: corsHeaders });
    }

    return new Response(JSON.stringify({
      success: true,
      message: smsResult.success ? '验证码已发送' : '验证码已生成（演示模式：请在控制台查看）',
      code: code, // 演示模式下返回验证码
      smsSent: smsResult.success,
    }), { headers: corsHeaders });

  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: corsHeaders,
    });
  }
});
