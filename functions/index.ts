import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  const corsHeaders = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
  };

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    
    const supabase = createClient(supabaseUrl, serviceKey);

    const adminUsername = 'admin';
    const adminPassword = 'admin123';
    const adminEmail = `${adminUsername}@xugong.app`;

    // 创建管理员账号
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: adminEmail,
      password: adminPassword,
      email_confirm: true,
      user_metadata: { username: adminUsername },
    });

    if (authError) {
      return new Response(JSON.stringify({
        success: false,
        error: authError.message,
      }), { headers: corsHeaders });
    }

    // 等待 profiles 记录自动创建
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 更新 profiles 表
    await supabase
      .from('profiles')
      .update({ username: adminUsername })
      .eq('id', authData.user.id);

    // 设置管理员角色
    await supabase.from('user_roles').insert({
      user_id: authData.user.id,
      role: 'admin',
    });

    return new Response(JSON.stringify({
      success: true,
      message: '管理员账号创建成功',
      username: adminUsername,
      password: adminPassword,
    }), { headers: corsHeaders });

  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: corsHeaders,
    });
  }
});