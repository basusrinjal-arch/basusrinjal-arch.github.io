# Packs the practice loan book (ecl-reserve-walk/output) into data/loans.bin: 11 bytes a loan, one column after another.
use strict; my($dir,$out)=@ARGV; my(%q,%u,@ids);
my %seg=("Home Loan"=>0,"LAP"=>1,"Auto Loan"=>2,"Personal Loan"=>3,"Credit Card"=>4); my %reg=(North=>0,South=>1,East=>2,West=>3);
open my $f,"$dir/universe.csv" or die; my $h=<$f>; while(<$f>){s/\r?\n//;my @a=split/,/;push @ids,$a[0];$u{$a[0]}={seg=>$seg{$a[1]},reg=>$reg{$a[2]},co=>$a[4] eq 'True',cl=>$a[5] eq 'True',q1=>$a[6] eq 'True',q2=>$a[7] eq 'True',new=>$a[8] eq 'True'}} close $f;
open $f,"$dir/loan_ecl_by_quarter.csv" or die; <$f>; while(<$f>){s/\r?\n//;my @a=split/,/;$q{$a[0]}{$a[1]}={st=>$a[3],ecl=>$a[9],ead=>$a[10],dpd=>$a[13],pd=>$a[14],seg=>$a[2]}} close $f;
my($me,$xe,$ma,$xa)=(1e9,0,1e9,0); my(%n,%e,%mv,%st);
for my $i(@ids){my $l=$q{$i};for my $k(qw(2027Q1 2027Q2)){my $r=$l->{$k} or next;$me=$r->{ecl} if $r->{ecl}>0&&$r->{ecl}<$me;$xe=$r->{ecl} if $r->{ecl}>$xe;$ma=$r->{ead} if $r->{ead}>0&&$r->{ead}<$ma;$xa=$r->{ead} if $r->{ead}>$xa;$n{$k}{$r->{st}}++;$e{$k}{$r->{st}}+=$r->{ecl}/100}
 my $x=$u{$i};$st{$x->{new}?'new':$x->{co}?'written off':$x->{cl}?'closed':'stays'}++; $mv{($l->{'2027Q1'}?$l->{'2027Q1'}{st}:0).'>'.($l->{'2027Q2'}?$l->{'2027Q2'}{st}:0)}++}
printf "loans %d first %s last %s in order %s\n",scalar @ids,$ids[0],$ids[-1],(join(',',@ids) eq join(',',sort @ids)?'yes':'no');
print "$_: ".join(', ',map{"$_=$st{$_}"}sort keys %st)."\n" for 'status'; print "moves: ".join(', ',map{"$_=$mv{$_}"}sort keys %mv)."\n";
for my $k(sort keys %n){printf "%s: %s\n",$k,join(' | ',map{sprintf "stage %d %d loans %.4f Cr",$_,$n{$k}{$_},$e{$k}{$_}}1..3)}
printf "ecl %.6f..%.3f lakh, ead %.4f..%.2f lakh\n",$me,$xe,$ma,$xa;
my @lim=(log($me*.999),log($xe*1.001),log($ma*.999),log($xa*1.001));
my $qz=sub{my($v,$a,$b)=@_;$v>0?1+int(.5+65534*(log($v)-$a)/($b-$a)):0};
my @c=('')x7; my %dp;
for my $i(@ids){my($x,$a,$b)=($u{$i},$q{$i}{'2027Q1'},$q{$i}{'2027Q2'});my $z=$b||$a; my $s=$x->{new}?3:$x->{co}?2:$x->{cl}?1:0;
 $c[0].=pack'C',$x->{seg}|$x->{reg}<<3; $c[1].=pack'C',($a?$a->{st}:0)|($b?$b->{st}:0)<<2|$s<<4; $c[2].=pack'v',int(.5+65535*$z->{pd}); $c[3].=pack'C',$z->{dpd}>255?255:$z->{dpd}; $dp{max}=$z->{dpd} if $z->{dpd}>($dp{max}||0);
 $c[4].=pack'v',$qz->($a?$a->{ecl}:0,@lim[0,1]); $c[5].=pack'v',$qz->($b?$b->{ecl}:0,@lim[0,1]); $c[6].=pack'v',$qz->($z->{ead},@lim[2,3])}
open my $o,'>:raw',$out or die; print $o pack('Vf<4',scalar @ids,@lim),$c[4],$c[5],$c[6],$c[2],@c[0,1,3]; close $o; print "max days late $dp{max}; bytes ",-s $out,"\n";
