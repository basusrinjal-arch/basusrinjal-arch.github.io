# Reads loans.bin back the way loans.js does and compares every loan and quarter with the source file.
use strict; my($bin,$csv)=@ARGV; open my $b,'<:raw',$bin or die; local $/; my $d=<$b>; close $b; my($N,@l)=unpack 'Vf<4',$d; my $o=20;
my @c; for(0..3){push @c,[unpack 'v*',substr($d,$o,2*$N)];$o+=2*$N} for(0..2){push @c,[unpack 'C*',substr($d,$o,$N)];$o+=$N} die "length" unless $o==length $d;
my $ex=sub{my($q,$a,$b)=@_;$q?exp($a+($q-1)/65534*($b-$a)):0}; my @S=("Home Loan","LAP","Auto Loan","Personal Loan","Credit Card"); my @R=qw(North South East West);
$/="\n"; open my $f,$csv or die; <$f>; my($n,$bad,$w,$wa)=(0,0,0,0); my %t; my %last; my @rows; while(<$f>){s/\r?\n//;my @a=split/,/;push @rows,\@a;$last{$a[0]}=$a[1]}
for my $a(@rows){my $i=$a->[0]=~/^L(\d+)/?$1-100000:substr($a->[0],1)-900000+14400; my $q2=$a->[1] eq '2027Q2'; $n++;
 my $e=$ex->($c[$q2?1:0][$i],@l[0,1]); my $st=$q2?$c[5][$i]>>2&3:$c[5][$i]&3; my $r=abs($e/$a->[9]-1); $w=$r if $r>$w; $t{$a->[1]}+=$e;
 my $ok=$st==$a->[3]&&$S[$c[4][$i]&7] eq $a->[2]&&$R[$c[4][$i]>>3] eq $a->[11]&&$r<.001;
 if($last{$a->[0]} eq $a->[1]){my $x=abs($ex->($c[2][$i],@l[2,3])/$a->[10]-1);$wa=$x if $x>$wa;$ok&&=$x<.001;$ok&&=abs($c[3][$i]/65535-$a->[14])<.00001;$ok&&=$c[6][$i]==($a->[13]>255?255:$a->[13])}
 $bad++ unless $ok; print "bad: @$a[0..3]\n" if !$ok&&$bad<4}
printf "%d loan-quarters checked, %d wrong; largest rounding: reserve %.4f%%, amount %.4f%%; totals %.4f and %.4f Cr\n",$n,$bad,$w*100,$wa*100,$t{'2027Q1'}/100,$t{'2027Q2'}/100;
