import { supabase } from '../config/supabase';
import { NomePapel } from './regrasPapeis';

function exigirBanco() {
  if (!supabase) {
    throw new Error('Banco de dados ainda não configurado no .env.');
  }
  return supabase;
}

// Lê no banco os papéis atuais da pessoa (ex.: ['ALUNO', 'PROFESSOR']).
export async function buscarPapeis(idUsuario: number): Promise<string[]> {
  const { data, error } = await exigirBanco()
    .from('usuario_papel')
    .select('papel ( nome )')
    .eq('id_usuario', idUsuario);

  if (error) throw new Error(error.message);

  return (data || [])
    .map((linha: any) => linha.papel?.nome)
    .filter((nome: unknown): nome is string => typeof nome === 'string');
}

export async function buscarIdPapel(nome: NomePapel): Promise<number> {
  const { data, error } = await exigirBanco()
    .from('papel')
    .select('id_papel')
    .eq('nome', nome)
    .single();

  if (error || !data) throw new Error(`Papel ${nome} não encontrado no banco.`);
  return data.id_papel;
}

// Dá um papel à pessoa. Se ela já tiver, não faz nada.
export async function atribuirPapel(idUsuario: number, nome: NomePapel): Promise<void> {
  const idPapel = await buscarIdPapel(nome);
  const { error } = await exigirBanco()
    .from('usuario_papel')
    .upsert([{ id_usuario: idUsuario, id_papel: idPapel }], {
      onConflict: 'id_usuario,id_papel',
      ignoreDuplicates: true,
    });

  if (error) throw new Error(error.message);
}
