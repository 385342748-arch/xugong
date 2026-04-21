import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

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
    const { phone, code } = await req.json();

    if (!phone || !code) {
      return new Response(JSON.stringify({ error: '手机号和验证码不能为空' }), {
        status: 400,
        headers: corsHeaders,
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // 验证验证码
    const { data: smsCode } = await supabaseAdmin
      .from('sms_codes')
      .select('*')
      .eq('phone', phone)
      .eq('code', code)
      .eq('used', false)
      .gt('expires_at', new Date().toISOString())
      .single();

    if (!smsCode) {
      return new Response(JSON.stringify({ error: '验证码无效或已过期' }), {
        status: 400,
        headers: corsHeaders,
      });
    }

    // 标记验证码已使用
    await supabaseAdmin.from('sms_codes').update({ used: true }).eq('id', smsCode.id);

    // 查找用户
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('phone', phone)
      .single();

    if (!profile) {
      return new Response(JSON.stringify({ error: '用户不存在' }), {
        status: 404,
        headers: corsHeaders,
      });
    }

    // 获取用户session
    const { data: userData } = await supabaseAdmin.auth.admin.getUserById(profile.id);

    if (!userData.user) {
      return new Response(JSON.stringify({ error: '用户不存在' }), {
        status: 404,
        headers: corsHeaders,
      });
    }

    // 创建session
    const { data: sessionData, error: sessionError } = await supabaseAdmin.auth.admin.createUser({
      email: userData.user.email,
      email_confirm: true,
    });

    if (sessionError) {
      throw sessionError;
    }

    return new Response(JSON.stringify({
      success: true,
      user: userData.user,
      message: '登录成功',
    }), {
      headers: corsHeaders,
    });

  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message || '验证失败' }), {
      status: 500,
      headers: corsHeaders,
    });
  }
});
