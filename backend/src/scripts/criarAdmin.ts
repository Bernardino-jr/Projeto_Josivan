// Uso (uma única vez, na pasta backend):  npm run criar-admin -- <matrícula>
// Dá o papel ADMINISTRADOR a um usuário já cadastrado. Depois disso,
// os demais papéis são gerenciados pela tela "Usuários" do sistema.
import { supabase } from '../config/supabase';
import { atribuirPapel } from '../services/papeis';

async function criarAdmin() {
  const matricula = process.argv[2]?.trim();

  if (!matricula) {
    console.error('Informe a matrícula. Exemplo: npm run criar-admin -- 01888691');
    process.exit(1);
  }
  if (!supabase) {
    console.error('Banco de dados não configurado no backend/.env.');
    process.exit(1);
  }

  const { data: usuario } = await supabase
    .from('usuario')
    .select('id_usuario, nome_completo')
    .eq('matricula', matricula)
    .maybeSingle();

  if (!usuario) {
    console.error(`Nenhum usuário com a matrícula ${matricula}. Cadastre-se pela tela primeiro.`);
    process.exit(1);
  }

  await atribuirPapel(usuario.id_usuario, 'ADMINISTRADOR');
  console.log(`✅ ${usuario.nome_completo} (${matricula}) agora é ADMINISTRADOR.`);
}

criarAdmin().catch((erro) => {
  console.error('Falha ao criar administrador:', erro.message);
  process.exit(1);
});
